import test from "node:test";
import assert from "node:assert/strict";
import { CART_STORAGE_KEY, MAX_ITEM_QUANTITY, createCartStore } from "../cart-store.js";
import { getProduct } from "../products.js";

const shirt = { productId: "linen-shirt", colorId: "marfim", size: "M" };
const bag = { productId: "leather-bag", colorId: "chocolate", size: "Único" };

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

function emitStorage(target, storage, key = CART_STORAGE_KEY) {
  const event = new Event("storage");
  Object.defineProperties(event, { key: { value: key }, storageArea: { value: storage } });
  target.dispatchEvent(event);
}

test("combines matching variants while keeping sizes and colors separate", () => {
  const store = createCartStore({ storage: memoryStorage() });
  assert.equal(store.addItem(shirt).ok, true);
  assert.equal(store.addItem({ ...shirt, quantity: 2 }).ok, true);
  store.addItem({ ...shirt, size: "P" });
  store.addItem({ ...shirt, colorId: "oliva" });
  const snapshot = store.getSnapshot();
  assert.deepEqual(snapshot.items.map((item) => item.quantity), [3, 1, 1]);
  assert.equal(new Set(snapshot.items.map((item) => item.key)).size, 3);
  assert.equal(snapshot.itemCount, 5);
});

test("derives all prices and totals from current catalog data, in cents", () => {
  const store = createCartStore({ storage: memoryStorage() });
  store.addItem({ ...shirt, quantity: 2, price: 0.01, unitPriceCents: 1 });
  store.addItem(bag);
  const snapshot = store.getSnapshot();
  assert.equal(snapshot.items[0].unitPriceCents, 24900);
  assert.equal(snapshot.items[0].lineTotalCents, 49800);
  assert.equal(snapshot.subtotalCents, 82700);
  assert.equal(snapshot.items[0].product, getProduct(shirt.productId));
  assert.equal(snapshot.items[0].color.id, "marfim");
});

test("rejects invalid, fractional and excessive quantities without changing the cart", () => {
  const store = createCartStore({ storage: memoryStorage() });
  store.addItem({ ...shirt, quantity: MAX_ITEM_QUANTITY });
  const key = store.getSnapshot().items[0].key;
  const before = store.getSnapshot();
  assert.equal(store.addItem(shirt).code, "quantity_limit");
  for (const quantity of [null, 0, -1, 1.5, "2", NaN, Infinity, 11]) {
    assert.equal(store.addItem({ ...bag, quantity }).ok, false);
    assert.equal(store.setQuantity(key, quantity).ok, false);
  }
  assert.deepEqual(store.getSnapshot(), before);
  assert.equal(store.setQuantity(key, 2).ok, true);
  assert.equal(store.getSnapshot().itemCount, 2);
});

test("requires a real product, color and available size", () => {
  const store = createCartStore({ storage: memoryStorage() });
  assert.equal(store.addItem(null).code, "invalid_item");
  assert.equal(store.addItem({ ...shirt, productId: "missing" }).code, "invalid_product");
  assert.equal(store.addItem({ ...shirt, colorId: "missing" }).code, "invalid_color");
  assert.equal(store.addItem({ ...shirt, size: "missing" }).code, "invalid_size");
  assert.equal(store.addItem({ ...shirt, size: "GG" }).code, "unavailable_variant");
  assert.equal(store.addItem({ ...shirt, colorId: "oliva", size: "PP" }).code, "unavailable_variant");
  assert.equal(store.getSnapshot().itemCount, 0);
});

test("persists only variant data and restores selections in a new store", () => {
  const storage = memoryStorage({ "vitrine:unrelated": "preserved" });
  const first = createCartStore({ storage });
  first.addItem({ ...shirt, quantity: 2 });
  first.addItem(bag);
  assert.deepEqual(JSON.parse(storage.getItem(CART_STORAGE_KEY)), {
    version: 1,
    items: [{ ...shirt, quantity: 2 }, { ...bag, quantity: 1 }],
  });
  assert.deepEqual(createCartStore({ storage }).getSnapshot(), first.getSnapshot());
  assert.equal(storage.getItem("vitrine:unrelated"), "preserved");
});

test("remove supports undo, including merging with a variant added after removal", () => {
  const store = createCartStore({ storage: memoryStorage() });
  store.addItem({ ...shirt, quantity: 3 });
  const key = store.getSnapshot().items[0].key;
  const removed = store.removeItem(key);
  assert.deepEqual(removed, { ok: true, code: "removed", item: { ...shirt, quantity: 3 } });
  assert.equal(store.getSnapshot().subtotalCents, 0);
  assert.equal(store.removeItem(key).code, "not_found");
  assert.equal(store.setQuantity(key, 2).code, "not_found");
  store.addItem(shirt);
  assert.equal(store.addItem(removed.item).ok, true);
  assert.equal(store.getSnapshot().items.length, 1);
  assert.equal(store.getSnapshot().itemCount, 4);
  const removedAgain = store.removeItem(key);
  store.addItem({ ...shirt, quantity: 8 });
  assert.equal(store.addItem(removedAgain.item).code, "quantity_limit");
  assert.equal(store.getSnapshot().itemCount, 8);
});

test("recovers malformed storage and unsupported versions without throwing", () => {
  for (const raw of ["broken json", "null", "[]", "{}", '{"version":2,"items":[]}', '{"version":1,"items":null}']) {
    const storage = memoryStorage({ [CART_STORAGE_KEY]: raw });
    const store = createCartStore({ storage });
    assert.equal(store.getSnapshot().itemCount, 0);
    assert.equal(store.addItem(shirt).ok, true);
  }
});

test("drops stale or invalid saved variants, strips prices, and caps valid duplicates", () => {
  const storage = memoryStorage({ [CART_STORAGE_KEY]: JSON.stringify({
    version: 1,
    items: [
      { ...shirt, quantity: 6, price: -999, key: "untrusted" },
      { ...shirt, quantity: 6 },
      { ...bag, quantity: 2 },
      { ...shirt, size: "GG", quantity: 1 },
      { ...shirt, productId: "gone", quantity: 1 },
      { ...shirt, colorId: "gone", quantity: 1 },
      { ...shirt, size: "gone", quantity: 1 },
      { ...shirt, size: "P", quantity: "2" },
      { ...shirt, size: "P", quantity: 0 },
      { ...shirt, size: "P", quantity: 11 },
      null, [], "shirt",
    ],
  }) });
  const snapshot = createCartStore({ storage }).getSnapshot();
  assert.equal(snapshot.items.length, 2);
  assert.equal(snapshot.items[0].quantity, 10);
  assert.equal(snapshot.subtotalCents, 314800);
  assert.deepEqual(JSON.parse(storage.getItem(CART_STORAGE_KEY)).items, [
    { ...shirt, quantity: 10 }, { ...bag, quantity: 2 },
  ]);
});

test("works in memory when storage is absent or reading is blocked", () => {
  for (const storage of [null, { getItem() { throw new Error("blocked"); }, setItem() {} }]) {
    const target = new EventTarget();
    const store = createCartStore({ storage, eventTarget: target });
    store.addItem(shirt);
    store.refresh();
    target.dispatchEvent(new Event("pageshow"));
    emitStorage(target, storage);
    assert.equal(store.getSnapshot().persistent, false);
    assert.equal(store.getSnapshot().itemCount, 1);
  }
});

test("a failed write keeps the latest cart in memory through refresh and browser events", () => {
  const storage = memoryStorage();
  const target = new EventTarget();
  const store = createCartStore({ storage, eventTarget: target });
  store.addItem(shirt);
  storage.setItem = () => { throw new Error("quota exceeded"); };
  assert.equal(store.addItem(bag).ok, true);
  store.refresh();
  target.dispatchEvent(new Event("pageshow"));
  emitStorage(target, storage);
  assert.equal(store.getSnapshot().persistent, false);
  assert.equal(store.getSnapshot().itemCount, 2);
});

test("a later read failure preserves existing memory and notifies persistence changes", () => {
  const storage = memoryStorage();
  const store = createCartStore({ storage });
  store.addItem(shirt);
  const changes = [];
  store.subscribe((snapshot) => changes.push(snapshot));
  storage.getItem = () => { throw new Error("blocked"); };
  store.refresh();
  assert.equal(store.getSnapshot().itemCount, 1);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].persistent, false);
});

test("syncs other-tab changes and clearing, ignores unrelated keys and storage areas", () => {
  const storage = memoryStorage();
  const target = new EventTarget();
  const store = createCartStore({ storage, eventTarget: target });
  const changes = [];
  store.subscribe((snapshot) => changes.push(snapshot));
  storage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, items: [{ ...bag, quantity: 2 }] }));
  emitStorage(target, storage, "other:key");
  emitStorage(target, memoryStorage());
  assert.equal(store.getSnapshot().itemCount, 0);
  emitStorage(target, storage);
  assert.equal(store.getSnapshot().itemCount, 2);
  assert.equal(changes.length, 1);
  emitStorage(target, storage);
  assert.equal(changes.length, 1);
  storage.removeItem(CART_STORAGE_KEY);
  emitStorage(target, storage, null);
  assert.equal(store.getSnapshot().itemCount, 0);
  assert.equal(changes.length, 2);
});

test("pageshow refreshes stale back-forward cache state", () => {
  const storage = memoryStorage();
  const target = new EventTarget();
  const store = createCartStore({ storage, eventTarget: target });
  storage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, items: [{ ...shirt, quantity: 3 }] }));
  target.dispatchEvent(new Event("pageshow"));
  assert.equal(store.getSnapshot().itemCount, 3);
});

test("mutations preserve newer changes from another tab before storage events arrive", () => {
  const storage = memoryStorage();
  const firstTab = createCartStore({ storage });
  const secondTab = createCartStore({ storage });

  firstTab.addItem(shirt);
  const shirtKey = firstTab.getSnapshot().items[0].key;
  secondTab.addItem(bag);
  const bagKey = secondTab.getSnapshot().items.find((item) => item.productId === bag.productId).key;
  assert.equal(createCartStore({ storage }).getSnapshot().items.length, 2);

  firstTab.addItem(shirt);
  assert.equal(firstTab.getSnapshot().itemCount, 3);
  assert.equal(firstTab.setQuantity(shirtKey, 3).ok, true);
  assert.equal(createCartStore({ storage }).getSnapshot().itemCount, 4);

  assert.equal(secondTab.removeItem(bagKey).ok, true);
  const saved = createCartStore({ storage }).getSnapshot();
  assert.equal(saved.items.length, 1);
  assert.equal(saved.items[0].productId, shirt.productId);
  assert.equal(saved.items[0].quantity, 3);
});

test("notifies changes, supports unsubscribe, and snapshots cannot mutate stored quantities", () => {
  const store = createCartStore({ storage: memoryStorage() });
  const changes = [];
  const unsubscribe = store.subscribe((snapshot) => changes.push(snapshot));
  store.addItem(shirt);
  const snapshot = store.getSnapshot();
  snapshot.items[0].quantity = 99;
  snapshot.items.splice(0);
  assert.equal(store.getSnapshot().itemCount, 1);
  store.setQuantity(store.getSnapshot().items[0].key, 2);
  assert.equal(changes.length, 2);
  unsubscribe();
  store.addItem(bag);
  assert.equal(changes.length, 2);
});

test("checkout clears only the reviewed selection and cannot be submitted twice", () => {
  const storage = memoryStorage();
  const store = createCartStore({ storage });
  store.addItem(shirt);
  store.addItem(bag);
  const reviewed = store.getSnapshot();
  const changes = [];
  store.subscribe((snapshot) => changes.push(snapshot));
  assert.equal(store.completeCheckout(reviewed.items).ok, true);
  assert.equal(store.getSnapshot().itemCount, 0);
  assert.equal(createCartStore({ storage }).getSnapshot().itemCount, 0);
  assert.equal(changes.length, 1);
  assert.equal(store.completeCheckout(reviewed.items).code, "cart_changed");
});

test("checkout preserves a newer selection saved by another tab", () => {
  const storage = memoryStorage();
  const firstTab = createCartStore({ storage });
  firstTab.addItem(shirt);
  const reviewed = firstTab.getSnapshot();
  const otherTab = createCartStore({ storage });
  otherTab.addItem(bag);
  assert.equal(firstTab.completeCheckout(reviewed.items).code, "cart_changed");
  assert.equal(createCartStore({ storage }).getSnapshot().itemCount, 2);
  const updatedReview = firstTab.getSnapshot();
  assert.equal(firstTab.completeCheckout(updatedReview.items).ok, true);
});

test("checkout remains available in memory when storage is blocked", () => {
  const store = createCartStore({ storage: null });
  store.addItem(shirt);
  const result = store.completeCheckout(store.getSnapshot().items);
  assert.equal(result.ok, true);
  assert.equal(result.persistent, false);
  assert.equal(store.getSnapshot().itemCount, 0);
});
