import test from "node:test";
import assert from "node:assert/strict";
import { CATALOG_STORAGE_KEY, baseProducts, catalogStore, createCatalogStore, getProduct, matchesSearch, products } from "../products.js";
import { CART_STORAGE_KEY, createCartStore } from "../cart-store.js";
import { createOrderReceipt, sanitizeReceipt } from "../checkout.js";

const shirt = { productId: "linen-shirt", colorId: "marfim", size: "M" };
const bag = { productId: "leather-bag", colorId: "chocolate", size: "Único" };
const savedCatalog = (overrides) => JSON.stringify({ version: 1, overrides });
const find = (store, id = shirt.productId) => store.getSnapshot().products.find((product) => product.id === id);

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

function emitStorage(target, storage, key = CATALOG_STORAGE_KEY) {
  const event = new Event("storage");
  Object.defineProperties(event, { key: { value: key }, storageArea: { value: storage } });
  target.dispatchEvent(event);
}

test("starts with six active base products and immutable catalog data", () => {
  const store = createCatalogStore({ storage: null });
  const snapshot = store.getSnapshot();
  assert.equal(snapshot.products.length, 6);
  assert.equal(snapshot.persistent, false);
  assert.ok(snapshot.products.every((product) => product.active && product.priceCents === Math.round(product.price * 100)));
  snapshot.products.pop();
  assert.equal(store.getSnapshot().products.length, 6);
  assert.throws(() => { find(store).name = "Changed outside store"; }, TypeError);
  assert.throws(() => { find(store).colors[0].id = "missing"; }, TypeError);
});

test("edits only permitted fields, preserves variants, and persists only overrides", () => {
  const storage = memoryStorage({ "other:data": "preserved" });
  const store = createCatalogStore({ storage });
  const original = find(store);
  const changes = { name: "Camisa Horizonte", priceCents: 12345, description: "Uma nova descrição da camisa.", active: false };
  assert.equal(store.updateProduct(shirt.productId, changes).ok, true);
  const edited = find(store);
  assert.equal(edited.price, 123.45);
  assert.equal(edited.colors, original.colors);
  assert.equal(edited.sizes, original.sizes);
  assert.equal(edited.image, original.image);
  assert.equal(baseProducts[0].name, original.name);
  assert.deepEqual(JSON.parse(storage.getItem(CATALOG_STORAGE_KEY)), { version: 1, overrides: { [shirt.productId]: changes } });
  assert.deepEqual(createCatalogStore({ storage }).getSnapshot(), store.getSnapshot());
  assert.equal(storage.getItem("other:data"), "preserved");
});

test("validates fields atomically and rejects attempts to change base catalog structure", () => {
  const storage = memoryStorage();
  const store = createCatalogStore({ storage });
  const invalidChanges = [
    null, [], {}, { name: " " }, { name: "x" }, { name: "n".repeat(101) }, { name: 123 },
    { description: "curta" }, { description: "d".repeat(1201) }, { description: false },
    { priceCents: 0 }, { priceCents: -1 }, { priceCents: 1.5 }, { priceCents: "100" },
    { priceCents: NaN }, { priceCents: Infinity }, { priceCents: 10000000 },
    { active: "false" }, { active: 0 }, { price: 15 }, { colors: [] },
    { name: "Nome válido", priceCents: -1 },
  ];
  for (const changes of invalidChanges) {
    const result = store.updateProduct(shirt.productId, changes);
    assert.equal(result.ok, false);
    assert.ok(Object.keys(result.errors).length);
    assert.equal(find(store).name, baseProducts[0].name);
    assert.equal(storage.getItem(CATALOG_STORAGE_KEY), null);
  }
  assert.equal(store.updateProduct("unknown", { name: "Nova peça" }).ok, false);
  assert.equal(store.getSnapshot().products.length, 6);
});

test("accepts boundary prices, trims text, supports partial edits and removes default overrides", () => {
  const storage = memoryStorage();
  const store = createCatalogStore({ storage });
  assert.equal(store.updateProduct(shirt.productId, { name: "  Camisa Nova  ", priceCents: 1 }).ok, true);
  assert.equal(find(store).name, "Camisa Nova");
  assert.equal(find(store).price, 0.01);
  store.updateProduct(shirt.productId, { priceCents: 9999999 });
  assert.equal(find(store).name, "Camisa Nova");
  assert.equal(find(store).price, 99999.99);
  store.updateProduct(shirt.productId, { name: baseProducts[0].name, priceCents: baseProducts[0].priceCents });
  assert.deepEqual(JSON.parse(storage.getItem(CATALOG_STORAGE_KEY)).overrides, {});
});

test("catalog names remain valid when checkout creates and sanitizes its receipt", () => {
  const original = getProduct(shirt.productId);
  const cart = createCartStore({ storage: null });
  const forbiddenNames = ["Camisa <Nova>", "Camisa > Nova", "Camisa\u0000Nova", "Camisa\u001fNova", "Camisa\u007fNova", "Camisa\nNova"];
  try {
    cart.addItem(shirt);
    for (const name of forbiddenNames) {
      const result = catalogStore.updateProduct(shirt.productId, { name });
      assert.equal(result.ok, false);
      assert.ok(result.errors.name);
      assert.equal(getProduct(shirt.productId).name, original.name);
      assert.equal(cart.getSnapshot().itemCount, 1);
      const stored = createCatalogStore({ storage: memoryStorage({
        [CATALOG_STORAGE_KEY]: savedCatalog({ [shirt.productId]: { name, priceCents: 15000 } }),
      }) });
      assert.equal(find(stored).name, original.name);
      assert.equal(find(stored).priceCents, 15000);
    }
    const name = "Camisa Linho & Algodão — Edição 'Verão'";
    assert.equal(catalogStore.updateProduct(shirt.productId, { name: `  ${name.replace(" & ", "   &   ")}  ` }).ok, true);
    const receipt = createOrderReceipt(cart.getSnapshot(), { deliveryMethod: "standard", paymentMethod: "pix" });
    assert.equal(receipt.items[0].name, name);
    assert.equal(sanitizeReceipt(receipt).items[0].name, name);
    assert.equal(cart.completeCheckout(cart.getSnapshot().items).ok, true);
  } finally {
    catalogStore.updateProduct(shirt.productId, { name: original.name });
  }
});

test("sanitizes stored overrides without accepting unknown products, fields or invalid values", () => {
  const storage = memoryStorage({ [CATALOG_STORAGE_KEY]: savedCatalog({
    [shirt.productId]: { name: "Camisa Atualizada", priceCents: -10, description: "curta", active: false, colors: [], image: "https://invalid.example/image" },
    [bag.productId]: { priceCents: 10050, active: "false" },
    invented: { name: "Produto inventado", priceCents: 1, active: true },
  }) });
  const store = createCatalogStore({ storage });
  assert.equal(find(store).name, "Camisa Atualizada");
  assert.equal(find(store).priceCents, 24900);
  assert.equal(find(store).description, baseProducts[0].description);
  assert.equal(find(store).active, false);
  assert.equal(find(store).colors, baseProducts[0].colors);
  assert.equal(find(store, bag.productId).active, true);
  assert.equal(store.getSnapshot().products.length, 6);
  assert.deepEqual(JSON.parse(storage.getItem(CATALOG_STORAGE_KEY)), { version: 1, overrides: {
    [shirt.productId]: { name: "Camisa Atualizada", active: false },
    [bag.productId]: { priceCents: 10050 },
  } });
});

test("malformed and unsupported storage safely falls back to base products", () => {
  for (const raw of ["broken json", "null", "[]", "{}", '{"version":2,"overrides":{}}', '{"version":1,"overrides":[]}']) {
    const storage = memoryStorage({ [CATALOG_STORAGE_KEY]: raw });
    const store = createCatalogStore({ storage });
    assert.deepEqual(store.getSnapshot().products, [...baseProducts]);
    assert.equal(store.updateProduct(shirt.productId, { priceCents: 12500 }).ok, true);
  }
});

test("storage events and pageshow synchronize catalog changes and clearing", () => {
  const storage = memoryStorage();
  const target = new EventTarget();
  const store = createCatalogStore({ storage, eventTarget: target });
  const events = [];
  store.subscribe((snapshot) => events.push(snapshot));
  storage.setItem(CATALOG_STORAGE_KEY, savedCatalog({ [shirt.productId]: { active: false } }));
  emitStorage(target, storage, "unrelated");
  emitStorage(target, memoryStorage());
  assert.equal(find(store).active, true);
  emitStorage(target, storage);
  assert.equal(find(store).active, false);
  assert.equal(events.length, 1);
  emitStorage(target, storage);
  assert.equal(events.length, 1);
  storage.setItem(CATALOG_STORAGE_KEY, savedCatalog({ [shirt.productId]: { name: "Camisa Nova" } }));
  target.dispatchEvent(new Event("pageshow"));
  assert.equal(find(store).name, "Camisa Nova");
  storage.removeItem(CATALOG_STORAGE_KEY);
  emitStorage(target, storage, null);
  assert.equal(find(store).name, baseProducts[0].name);
  assert.equal(find(store).active, true);
  assert.equal(events.length, 3);
});

test("partial updates merge newer edits from another tab before storage events arrive", () => {
  const storage = memoryStorage();
  const first = createCatalogStore({ storage });
  const second = createCatalogStore({ storage });
  first.updateProduct(shirt.productId, { name: "Camisa Horizonte" });
  second.updateProduct(shirt.productId, { priceCents: 20000 });
  first.updateProduct(bag.productId, { active: false });
  const restored = createCatalogStore({ storage });
  assert.equal(find(restored).name, "Camisa Horizonte");
  assert.equal(find(restored).priceCents, 20000);
  assert.equal(find(restored, bag.productId).active, false);
});

test("notifies same-page edits, supports unsubscribe and keeps edits when storage writes fail", () => {
  const storage = memoryStorage();
  const target = new EventTarget();
  const store = createCatalogStore({ storage, eventTarget: target });
  const events = [];
  const unsubscribe = store.subscribe((snapshot) => events.push(snapshot));
  store.updateProduct(shirt.productId, { name: "Camisa Nova" });
  assert.equal(events.length, 1);
  storage.setItem = () => { throw new Error("quota exceeded"); };
  store.updateProduct(shirt.productId, { priceCents: 17500 });
  store.refresh();
  target.dispatchEvent(new Event("pageshow"));
  emitStorage(target, storage);
  assert.equal(find(store).name, "Camisa Nova");
  assert.equal(find(store).priceCents, 17500);
  assert.equal(store.getSnapshot().persistent, false);
  assert.equal(events.length, 2);
  unsubscribe();
  store.updateProduct(shirt.productId, { active: false });
  assert.equal(events.length, 2);
});

test("blocked storage reads preserve catalog edits and report memory fallback", () => {
  const storage = memoryStorage();
  const store = createCatalogStore({ storage });
  store.updateProduct(shirt.productId, { name: "Camisa da Sessão" });
  storage.getItem = () => { throw new Error("blocked"); };
  store.refresh();
  assert.equal(store.getSnapshot().persistent, false);
  assert.equal(find(store).name, "Camisa da Sessão");
  store.updateProduct(shirt.productId, { priceCents: 15000 });
  assert.equal(find(store).priceCents, 15000);
  const blocked = createCatalogStore({ storage });
  assert.equal(blocked.getSnapshot().persistent, false);
  assert.equal(blocked.updateProduct(shirt.productId, { active: false }).ok, true);
});

test("public products include only active items while administrative lookups retain all products", () => {
  const original = getProduct(shirt.productId);
  try {
    catalogStore.updateProduct(shirt.productId, { name: "Camisa Aurora", active: false });
    assert.equal(products.length, 5);
    assert.equal(getProduct(shirt.productId), undefined);
    const hidden = getProduct(shirt.productId, { includeInactive: true });
    assert.equal(hidden.active, false);
    assert.equal(hidden.name, "Camisa Aurora");
    assert.equal(matchesSearch(hidden, "aurora"), true);
    catalogStore.updateProduct(shirt.productId, { active: true });
    assert.equal(products.length, 6);
    assert.equal(getProduct(shirt.productId).name, "Camisa Aurora");
  } finally {
    catalogStore.updateProduct(shirt.productId, { name: original.name, active: original.active });
  }
});

test("cart snapshots and subscribers immediately use edited product names and prices", () => {
  const storage = memoryStorage();
  const catalog = createCatalogStore({ storage });
  const cart = createCartStore({ storage, catalogStore: catalog });
  cart.addItem({ ...shirt, quantity: 2 });
  const events = [];
  cart.subscribe((snapshot) => events.push(snapshot));
  catalog.updateProduct(shirt.productId, { name: "Camisa Atual", priceCents: 10001 });
  const latest = events.at(-1);
  assert.equal(latest.items[0].product.name, "Camisa Atual");
  assert.equal(latest.items[0].unitPriceCents, 10001);
  assert.equal(latest.subtotalCents, 20002);
  assert.deepEqual(JSON.parse(storage.getItem(CART_STORAGE_KEY)).items, [{ ...shirt, quantity: 2 }]);
});

test("hiding a product reconciles persisted and memory carts without reviving it on reactivation", () => {
  for (const storage of [memoryStorage(), null]) {
    const catalog = createCatalogStore({ storage });
    const cart = createCartStore({ storage, catalogStore: catalog });
    cart.addItem(shirt);
    cart.addItem(bag);
    catalog.updateProduct(shirt.productId, { active: false });
    assert.deepEqual(cart.getSnapshot().items.map((item) => item.productId), [bag.productId]);
    assert.equal(cart.addItem(shirt).code, "invalid_product");
    catalog.updateProduct(shirt.productId, { active: true });
    assert.equal(cart.getSnapshot().itemCount, 1);
    if (storage) assert.deepEqual(JSON.parse(storage.getItem(CART_STORAGE_KEY)).items, [{ ...bag, quantity: 1 }]);
  }
});

test("checkout refuses stale prices and requires a new review before emptying the cart", () => {
  const storage = memoryStorage();
  const catalog = createCatalogStore({ storage });
  const cart = createCartStore({ storage, catalogStore: catalog });
  cart.addItem(shirt);
  const reviewed = cart.getSnapshot().items;
  catalog.updateProduct(shirt.productId, { priceCents: 20000 });
  assert.equal(cart.completeCheckout(reviewed).code, "cart_changed");
  assert.equal(cart.getSnapshot().itemCount, 1);
  assert.equal(cart.getSnapshot().subtotalCents, 20000);
  assert.equal(cart.completeCheckout([{ ...shirt, quantity: 1 }]).code, "cart_changed");
  assert.equal(cart.completeCheckout(cart.getSnapshot().items).ok, true);
});

test("a failed cart read still removes hidden products from its session data", () => {
  const catalog = createCatalogStore({ storage: null });
  const storage = memoryStorage();
  const cart = createCartStore({ storage, catalogStore: catalog });
  cart.addItem(shirt);
  cart.addItem(bag);
  storage.getItem = () => { throw new Error("blocked"); };
  const events = [];
  cart.subscribe((snapshot) => events.push(snapshot));
  catalog.updateProduct(shirt.productId, { active: false });
  assert.equal(events.length, 1);
  assert.equal(cart.getSnapshot().persistent, false);
  assert.equal(cart.getSnapshot().itemCount, 1);
  catalog.updateProduct(shirt.productId, { active: true });
  assert.deepEqual(cart.getSnapshot().items.map((item) => item.productId), [bag.productId]);
});

test("cart and checkout refresh catalog edits before delayed storage events", () => {
  const storage = memoryStorage();
  const catalog = createCatalogStore({ storage });
  const otherTab = createCatalogStore({ storage });
  const cart = createCartStore({ storage, catalogStore: catalog });
  cart.addItem(shirt);
  const reviewed = cart.getSnapshot().items;
  otherTab.updateProduct(shirt.productId, { priceCents: 15000 });
  assert.equal(cart.completeCheckout(reviewed).code, "cart_changed");
  assert.equal(cart.getSnapshot().items[0].unitPriceCents, 15000);
  otherTab.updateProduct(shirt.productId, { active: false });
  assert.equal(cart.addItem(shirt).code, "invalid_product");
  assert.equal(cart.getSnapshot().itemCount, 0);
});

test("catalog synchronization preserves newer cart variants saved in another tab", () => {
  const storage = memoryStorage();
  const catalog = createCatalogStore({ storage });
  const cart = createCartStore({ storage, catalogStore: catalog });
  cart.addItem(shirt);
  storage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, items: [{ ...shirt, quantity: 1 }, { ...bag, quantity: 2 }] }));
  catalog.updateProduct(shirt.productId, { active: false });
  assert.deepEqual(cart.getSnapshot().items.map(({ productId, quantity }) => ({ productId, quantity })), [{ productId: bag.productId, quantity: 2 }]);
});
