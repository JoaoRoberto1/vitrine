import test from "node:test";
import assert from "node:assert/strict";
import { createOrderReceipt } from "../checkout.js";
import { ORDER_STATUSES, ORDER_STORAGE_KEY, createOrderStore, getAllowedNextStatuses } from "../order-store.js";
import { catalogStore, getProduct } from "../products.js";

const now = "2026-12-23T15:30:00.000Z";
const shirt = { productId: "linen-shirt", colorId: "marfim", size: "M", quantity: 1 };
const makeReceipt = (id = "VTR-TEST-001", createdAt = now) => createOrderReceipt(
  { items: [shirt] }, { deliveryMethod: "standard", paymentMethod: "pix" }, { id, now: createdAt },
);
const storedOrder = (id = "VTR-TEST-001", createdAt = now) => ({
  ...makeReceipt(id, createdAt), status: "new", source: "checkout", updatedAt: createdAt,
});
const encode = (orders) => JSON.stringify({ version: 1, orders });

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

function storageEvent(target, key, storageArea) {
  const event = new Event("storage");
  Object.assign(event, { key, storageArea });
  target.dispatchEvent(event);
}

test("seeds twelve fictional orders from the last seven days only once", () => {
  const storage = memoryStorage({ unrelated: "keep" });
  const store = createOrderStore({ storage, now });
  const { orders, persistent } = store.getSnapshot();
  assert.equal(persistent, true);
  assert.equal(orders.length, 12);
  assert.equal(new Set(orders.map(({ id }) => id)).size, 12);
  assert.deepEqual(new Set(orders.map(({ status }) => status)), new Set(ORDER_STATUSES.map(({ id }) => id)));
  for (const order of orders) {
    assert.equal(order.source, "example");
    assert.ok(new Date(order.createdAt) <= new Date(now));
    assert.ok(new Date(order.createdAt) > new Date(new Date(now).getTime() - 7 * 86400000));
    assert.ok(order.items.length >= 1);
  }
  assert.deepEqual(JSON.parse(storage.getItem(ORDER_STORAGE_KEY)).orders, orders);
  assert.deepEqual(createOrderStore({ storage, now: "2027-01-01T00:00:00.000Z" }).getSnapshot().orders, orders);
  storage.setItem(ORDER_STORAGE_KEY, encode([]));
  assert.deepEqual(createOrderStore({ storage, now }).getSnapshot().orders, []);
  assert.equal(storage.getItem("unrelated"), "keep");
});

test("adds one sanitized checkout order and treats repeated ids as immutable", () => {
  const storage = memoryStorage();
  const store = createOrderStore({ storage, now, seed: false });
  const receipt = makeReceipt();
  const input = { ...receipt, email: "private@example.com", fullName: "Private Person", address: "Private address", status: "delivered", source: "example" };
  input.items = receipt.items.map((item) => ({ ...item, email: "private@example.com", image: "https://example.com/tracker" }));
  assert.deepEqual(store.addOrder(input), { ok: true, persistent: true });
  const expected = storedOrder();
  assert.deepEqual(store.getSnapshot().orders, [expected]);
  assert.equal(store.updateStatus(receipt.id, "preparing").ok, true);
  assert.equal(store.addOrder({ ...receipt, items: [{ ...receipt.items[0], name: "Rewritten", unitPriceCents: 1 }] }).ok, true);
  const saved = store.getSnapshot().orders[0];
  assert.equal(saved.status, "preparing");
  assert.equal(saved.items[0].name, receipt.items[0].name);
  assert.equal(saved.items[0].unitPriceCents, receipt.items[0].unitPriceCents);
  assert.equal(storage.getItem(ORDER_STORAGE_KEY).includes("Private"), false);
  assert.equal(storage.getItem(ORDER_STORAGE_KEY).includes("private@example.com"), false);
  assert.equal(storage.getItem(ORDER_STORAGE_KEY).includes("example.com/tracker"), false);
  input.items[0].name = "mutated";
  saved.items[0].name = "mutated";
  assert.equal(store.getSnapshot().orders[0].items[0].name, receipt.items[0].name);
});

test("allows only the documented forward transitions and cancellation before shipment", () => {
  assert.deepEqual(getAllowedNextStatuses("new"), ["preparing", "cancelled"]);
  assert.deepEqual(getAllowedNextStatuses("preparing"), ["shipped", "cancelled"]);
  assert.deepEqual(getAllowedNextStatuses("shipped"), ["delivered"]);
  for (const state of ["delivered", "cancelled", "missing", "toString", null]) {
    assert.deepEqual(getAllowedNextStatuses(state), []);
  }
  const copy = getAllowedNextStatuses("new");
  copy.push("shipped");
  assert.deepEqual(getAllowedNextStatuses("new"), ["preparing", "cancelled"]);
  let instant = now;
  const store = createOrderStore({ storage: null, now: () => instant, seed: false });
  const receipt = makeReceipt();
  store.addOrder(receipt);
  assert.equal(store.updateStatus("missing", "preparing").ok, false);
  for (const status of ["new", "shipped", "delivered", "invalid"]) assert.equal(store.updateStatus(receipt.id, status).ok, false);
  instant = "2026-12-23T16:00:00.000Z";
  assert.equal(store.updateStatus(receipt.id, "preparing").ok, true);
  assert.equal(store.getSnapshot().orders[0].updatedAt, instant);
  assert.equal(store.updateStatus(receipt.id, "shipped").ok, true);
  assert.equal(store.updateStatus(receipt.id, "cancelled").ok, false);
  assert.equal(store.updateStatus(receipt.id, "delivered").ok, true);
  assert.equal(store.updateStatus(receipt.id, "preparing").ok, false);
  const completed = store.getSnapshot().orders[0];
  for (const key of Object.keys(receipt)) assert.deepEqual(completed[key], receipt[key]);
  for (const id of ["VTR-CANCEL-NEW", "VTR-CANCEL-PREPARING"]) {
    store.addOrder(makeReceipt(id));
    if (id.endsWith("PREPARING")) store.updateStatus(id, "preparing");
    assert.equal(store.updateStatus(id, "cancelled").ok, true);
    assert.equal(store.updateStatus(id, "preparing").ok, false);
  }
});

test("restores valid records and removes corrupt records, duplicates and personal fields", () => {
  const receipt = storedOrder();
  const dirty = {
    ...receipt, email: "private@example.com", totalCents: 1, itemCount: 99,
    items: receipt.items.map((item) => ({ ...item, image: "javascript:alert(1)", colorLabel: "Injected", customer: "Private" })),
  };
  const invalid = [null, {}, { ...receipt, id: "<script>" }, { ...receipt, status: "paid" },
    { ...receipt, source: "unknown" }, { ...receipt, updatedAt: "bad date" },
    { ...receipt, updatedAt: "2026-01-01T00:00:00.000Z" }, { ...receipt, items: [] }];
  const storage = memoryStorage({ [ORDER_STORAGE_KEY]: encode([...invalid, dirty, receipt]) });
  const store = createOrderStore({ storage, now });
  assert.deepEqual(store.getSnapshot().orders, [receipt]);
  assert.deepEqual(JSON.parse(storage.getItem(ORDER_STORAGE_KEY)), { version: 1, orders: [receipt] });
  for (const raw of ["broken", "null", "[]", "{}", JSON.stringify({ version: 2, orders: [receipt] })]) {
    const broken = memoryStorage({ [ORDER_STORAGE_KEY]: raw });
    assert.deepEqual(createOrderStore({ storage: broken, now }).getSnapshot().orders, []);
    assert.deepEqual(JSON.parse(broken.getItem(ORDER_STORAGE_KEY)), { version: 1, orders: [] });
  }
});

test("invalid adds preserve the existing history", () => {
  const store = createOrderStore({ storage: memoryStorage(), now, seed: false });
  const receipt = makeReceipt();
  store.addOrder(receipt);
  for (const input of [null, {}, { ...receipt, items: [] }, { ...receipt, items: [{ ...receipt.items[0], unitPriceCents: -1 }] }]) {
    assert.equal(store.addOrder(input).ok, false);
    assert.deepEqual(store.getSnapshot().orders, [storedOrder()]);
  }
});

test("keeps only the newest two hundred orders during restoration and additions", () => {
  const orders = Array.from({ length: 205 }, (_, index) => storedOrder(
    `VTR-LIMIT-${String(index).padStart(3, "0")}`, new Date(new Date(now).getTime() + index * 1000).toISOString(),
  ));
  const storage = memoryStorage({ [ORDER_STORAGE_KEY]: encode(orders) });
  const store = createOrderStore({ storage, now, seed: false });
  assert.equal(store.getSnapshot().orders.length, 200);
  assert.equal(store.getSnapshot().orders[0].id, "VTR-LIMIT-204");
  assert.equal(store.getSnapshot().orders.at(-1).id, "VTR-LIMIT-005");
  store.addOrder(makeReceipt("VTR-LATEST", "2026-12-24T00:00:00.000Z"));
  assert.equal(store.getSnapshot().orders.length, 200);
  assert.equal(store.getSnapshot().orders[0].id, "VTR-LATEST");
  assert.equal(store.getSnapshot().orders.at(-1).id, "VTR-LIMIT-006");
});

test("synchronizes other tabs and pageshow and refreshes before writes", () => {
  const storage = memoryStorage();
  const target = new EventTarget();
  const first = createOrderStore({ storage, eventTarget: target, now, seed: false });
  const second = createOrderStore({ storage, now, seed: false });
  let notifications = 0;
  const unsubscribe = first.subscribe((snapshot) => {
    notifications += 1;
    snapshot.orders.length = 0;
  });
  second.addOrder(makeReceipt());
  storageEvent(target, "unrelated", storage);
  storageEvent(target, ORDER_STORAGE_KEY, memoryStorage());
  assert.equal(first.getSnapshot().orders.length, 0);
  storageEvent(target, ORDER_STORAGE_KEY, storage);
  assert.equal(first.getSnapshot().orders.length, 1);
  assert.equal(notifications, 1);
  second.updateStatus("VTR-TEST-001", "preparing");
  target.dispatchEvent(new Event("pageshow"));
  assert.equal(first.getSnapshot().orders[0].status, "preparing");
  assert.equal(notifications, 2);
  second.addOrder(makeReceipt("VTR-TEST-002"));
  first.addOrder(makeReceipt("VTR-TEST-003"));
  assert.equal(first.getSnapshot().orders.length, 3);
  assert.equal(second.refresh().orders.length, 3);
  unsubscribe();
  const previousNotifications = notifications;
  first.updateStatus("VTR-TEST-001", "shipped");
  assert.equal(notifications, previousNotifications);
  storage.removeItem(ORDER_STORAGE_KEY);
  storageEvent(target, null, storage);
  assert.deepEqual(first.getSnapshot().orders, []);
  assert.deepEqual(createOrderStore({ storage, now }).getSnapshot().orders, []);
});

test("continues in memory if storage is missing, blocked, full or fails later", () => {
  for (const storage of [null, {}, { getItem() { throw new Error("blocked"); }, setItem() {} },
    { getItem() { return null; }, setItem() { throw new Error("full"); } }]) {
    const store = createOrderStore({ storage, now, seed: false });
    assert.deepEqual(store.addOrder(makeReceipt()), { ok: true, persistent: false });
    assert.equal(store.updateStatus("VTR-TEST-001", "preparing").ok, true);
    assert.equal(store.refresh().orders[0].status, "preparing");
  }
  for (const method of ["getItem", "setItem"]) {
    const storage = memoryStorage();
    const store = createOrderStore({ storage, now, seed: false });
    store.addOrder(makeReceipt());
    storage[method] = () => { throw new Error("blocked"); };
    assert.deepEqual(store.addOrder(makeReceipt("VTR-TEST-002")), { ok: true, persistent: false });
    assert.equal(store.getSnapshot().orders.length, 2);
    assert.equal(store.updateStatus("VTR-TEST-001", "preparing").ok, true);
    assert.equal(store.refresh().orders.length, 2);
  }
});

test("uses localStorage by default and tolerates blocked access", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const storage = memoryStorage();
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: storage } });
    const store = createOrderStore({ now, seed: false });
    assert.deepEqual(store.addOrder(makeReceipt()), { ok: true, persistent: true });
    assert.equal(JSON.parse(storage.getItem(ORDER_STORAGE_KEY)).orders.length, 1);
    Object.defineProperty(globalThis, "window", {
      configurable: true, value: { get localStorage() { throw new Error("blocked"); } },
    });
    assert.deepEqual(createOrderStore({ now, seed: false }).addOrder(makeReceipt()), { ok: true, persistent: false });
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else delete globalThis.window;
  }
});

test("historical orders and examples survive renamed, repriced and hidden products", () => {
  const original = getProduct(shirt.productId, { includeInactive: true });
  const storage = memoryStorage();
  const store = createOrderStore({ storage, now, seed: false });
  const receipt = makeReceipt();
  store.addOrder(receipt);
  try {
    assert.equal(catalogStore.updateProduct(shirt.productId, { name: "Outro nome", priceCents: 999, active: false }).ok, true);
    assert.deepEqual(store.refresh().orders, [storedOrderFromReceipt(receipt)]);
    assert.deepEqual(createOrderStore({ storage, now }).getSnapshot().orders, [storedOrderFromReceipt(receipt)]);
    const examples = createOrderStore({ storage: memoryStorage(), now }).getSnapshot().orders;
    assert.equal(examples.length, 12);
    const originalItems = examples.flatMap((order) => order.items).filter((item) => item.productId === shirt.productId);
    assert.ok(originalItems.length > 0);
    for (const item of originalItems) {
      assert.equal(item.name, original.name);
      assert.equal(item.unitPriceCents, original.priceCents);
    }
  } finally {
    catalogStore.updateProduct(shirt.productId, {
      name: original.name, description: original.description, priceCents: original.priceCents, active: original.active,
    });
  }
});

function storedOrderFromReceipt(receipt) {
  return { ...receipt, status: "new", source: "checkout", updatedAt: receipt.createdAt };
}
