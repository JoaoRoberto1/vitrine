import test from "node:test";
import assert from "node:assert/strict";
import {
  BRAZIL_STATES, DELIVERY_OPTIONS, PAYMENT_METHODS, RECEIPT_STORAGE_KEY,
  calculateTotals, createOrderReceipt, createReceiptStore, sanitizeReceipt, validateCheckout,
} from "../checkout.js";
import { createCartStore } from "../cart-store.js";
import { catalogStore, getProduct } from "../products.js";

const shirt = { productId: "linen-shirt", colorId: "marfim", size: "M", quantity: 1 };
const bag = { productId: "leather-bag", colorId: "chocolate", size: "Único", quantity: 1 };
const choices = { deliveryMethod: "standard", paymentMethod: "pix" };
const receiptOptions = { id: "VTR-TEST-001", now: "2026-12-23T15:30:00.000Z" };
const form = {
  fullName: "Ana da Silva", email: "ana@example.com", postalCode: "01310-100",
  street: "Avenida Paulista", number: "100", complement: "", district: "Bela Vista", city: "São Paulo", state: "SP",
  ...choices,
};

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

const makeReceipt = () => createOrderReceipt({ items: [shirt, bag] }, choices, receiptOptions);

test("offers the two delivery and payment choices and all 27 Brazilian states", () => {
  assert.deepEqual(DELIVERY_OPTIONS.map(({ id, priceCents }) => ({ id, priceCents })), [
    { id: "standard", priceCents: 1990 }, { id: "express", priceCents: 3490 },
  ]);
  assert.deepEqual(PAYMENT_METHODS.map(({ id }) => id), ["pix", "card"]);
  assert.equal(new Set(BRAZIL_STATES).size, 27);
  assert.ok(BRAZIL_STATES.includes("DF"));
});

test("normalizes valid fields and keeps optional complement empty", () => {
  const result = validateCheckout({
    ...form, fullName: "  Ana   da\nSilva  ", email: "  ANA@EXAMPLE.COM ", state: " sp ",
    street: " Avenida   Paulista ", postalCode: " 01310 - 100 ", number: " s/n ", cpf: "discarded",
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.values, {
    ...form, fullName: "Ana da Silva", email: "ana@example.com", street: "Avenida Paulista",
    postalCode: "01310100", number: "s/n",
  });
});

test("validates every required field and accepts optional complement", () => {
  const result = validateCheckout({});
  assert.equal(result.ok, false);
  assert.deepEqual(Object.keys(result.errors).sort(), Object.keys(form).filter((key) => key !== "complement").sort());
  assert.equal(validateCheckout(null).ok, false);
  for (const key of Object.keys(form).filter((name) => name !== "complement")) {
    assert.ok(validateCheckout({ ...form, [key]: " " }).errors[key], key);
    assert.ok(validateCheckout({ ...form, [key]: {} }).errors[key], key);
  }
});

test("rejects malformed contact, postal code, state and methods", () => {
  const invalidValues = {
    fullName: ["Ana", "12 34", "<Ana> Silva", "a".repeat(101)],
    email: ["ana", "ana@example", "ana@@example.com", "ana silva@example.com", "a".repeat(255) + "@example.com"],
    postalCode: ["01310", "013101000", "abc01310100", "01310/100"],
    state: ["XX", "São Paulo"], deliveryMethod: ["overnight"], paymentMethod: ["cash"],
  };
  for (const [key, values] of Object.entries(invalidValues)) {
    for (const value of values) assert.ok(validateCheckout({ ...form, [key]: value }).errors[key], `${key}: ${value}`);
  }
});

test("bounds address fields without rejecting accents or numberless addresses", () => {
  for (const [key, max] of [["street", 150], ["number", 20], ["complement", 100], ["district", 100], ["city", 100]]) {
    assert.ok(validateCheckout({ ...form, [key]: "a".repeat(max + 1) }).errors[key], key);
  }
  assert.equal(validateCheckout({ ...form, number: "s/n", city: "Belém", district: "Sé", complement: "Bloco A, apto. 42" }).ok, true);
});

test("calculates delivery in cents, including the exact free shipping threshold", () => {
  for (const [subtotalCents, shippingCents] of [[49899, 1990], [49900, 0], [49901, 0]]) {
    assert.deepEqual(calculateTotals({ subtotalCents, itemCount: 2 }, "standard"), {
      subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents, itemCount: 2,
    });
  }
  assert.deepEqual(calculateTotals({ subtotalCents: 49900, itemCount: 2 }, "express"), {
    subtotalCents: 49900, shippingCents: 3490, totalCents: 53390, itemCount: 2,
  });
  for (const delivery of DELIVERY_OPTIONS) {
    assert.deepEqual(calculateTotals({ subtotalCents: 0, itemCount: 0 }, delivery.id), {
      subtotalCents: 0, shippingCents: 0, totalCents: 0, itemCount: 0,
    });
  }
});

test("rejects invalid delivery methods and inconsistent or unsafe totals", () => {
  assert.throws(() => calculateTotals({ subtotalCents: 0, itemCount: 0 }, "unknown"), /entrega/);
  for (const snapshot of [null, {}, { subtotalCents: -1, itemCount: 1 }, { subtotalCents: 0, itemCount: 1 },
    { subtotalCents: 100, itemCount: 0 }, { subtotalCents: 1.1, itemCount: 1 },
    { subtotalCents: 100, itemCount: "1" }, { subtotalCents: Infinity, itemCount: 1 },
    { subtotalCents: Number.MAX_SAFE_INTEGER, itemCount: 1 }]) {
    assert.throws(() => calculateTotals(snapshot, "express"));
  }
});

test("creates a catalog-based receipt from a real cart snapshot with no personal data", () => {
  const cart = createCartStore({ storage: null });
  cart.addItem({ ...shirt, quantity: 2 });
  cart.addItem(bag);
  const receipt = createOrderReceipt(cart.getSnapshot(), { ...form, paymentMethod: "card" }, receiptOptions);
  assert.deepEqual(Object.keys(receipt).sort(), [
    "version", "id", "createdAt", "items", "itemCount", "subtotalCents", "shippingCents", "totalCents", "deliveryMethod", "paymentMethod",
  ].sort());
  assert.deepEqual(receipt.items[0], {
    ...shirt, quantity: 2, name: getProduct(shirt.productId).name, colorLabel: "Marfim",
    image: getProduct(shirt.productId).colors[0].image, unitPriceCents: 24900, lineTotalCents: 49800,
  });
  assert.equal(receipt.id, "VTR-TEST-001");
  assert.equal(receipt.createdAt, receiptOptions.now);
  assert.equal(receipt.itemCount, 3);
  assert.equal(receipt.subtotalCents, 82700);
  assert.equal(receipt.shippingCents, 0);
  assert.equal(receipt.totalCents, 82700);
  assert.equal(receipt.paymentMethod, "card");
  for (const value of [form.fullName, form.email, form.street, form.postalCode]) {
    assert.equal(JSON.stringify(receipt).includes(value), false);
  }
});

test("ignores all supplied totals, names and images when creating a receipt", () => {
  const receipt = createOrderReceipt({
    items: [{ ...shirt, name: "Injected", image: "https://example.com/tracker", unitPriceCents: 1, lineTotalCents: 1 }],
    subtotalCents: 1, totalCents: 1, itemCount: 99,
  }, { ...choices, deliveryMethod: "express" }, receiptOptions);
  assert.equal(receipt.items[0].unitPriceCents, 24900);
  assert.equal(receipt.totalCents, 28390);
  assert.equal(receipt.itemCount, 1);
  assert.equal(receipt.items[0].name, getProduct(shirt.productId).name);
  assert.equal(receipt.items[0].image, getProduct(shirt.productId).colors[0].image);
});

test("rejects empty, invalid, unavailable or duplicate variants and invalid quantities", () => {
  for (const items of [[], [null], [[]], [{ ...shirt, productId: "gone" }], [{ ...shirt, colorId: "gone" }],
    [{ ...shirt, size: "gone" }], [{ ...shirt, size: "GG" }], [shirt, shirt],
    ...[0, -1, 1.5, "1", 11, Infinity, NaN].map((quantity) => [{ ...shirt, quantity }])]) {
    assert.throws(() => createOrderReceipt({ items }, choices, receiptOptions));
  }
  assert.throws(() => createOrderReceipt({}, choices, receiptOptions));
  assert.throws(() => createOrderReceipt({ items: [shirt] }, { ...choices, paymentMethod: "cash" }, receiptOptions));
  assert.throws(() => createOrderReceipt({ items: [shirt] }, { ...choices, deliveryMethod: "unknown" }, receiptOptions));
});

test("generates receipt metadata and validates injected test metadata", () => {
  const receipt = createOrderReceipt({ items: [shirt] }, choices, { now: () => new Date(receiptOptions.now) });
  assert.match(receipt.id, /^VTR-[A-Z0-9]+-[A-Z0-9]+$/);
  assert.equal(receipt.createdAt, receiptOptions.now);
  for (const id of ["<script>", "https://example.com", "VTR-", "VTR-" + "A".repeat(65), 123]) {
    assert.throws(() => createOrderReceipt({ items: [shirt] }, choices, { ...receiptOptions, id }));
  }
  for (const now of ["not a date", Infinity, {}]) {
    assert.throws(() => createOrderReceipt({ items: [shirt] }, choices, { ...receiptOptions, now }));
  }
});

test("persists only the latest sanitized receipt and restores a copy", () => {
  const storage = memoryStorage({ unrelated: "preserved" });
  const store = createReceiptStore({ storage });
  assert.equal(store.get(), null);
  const receipt = makeReceipt();
  assert.deepEqual(store.save({ ...receipt, ...form, cardNumber: "discarded" }), { persistent: true });
  assert.deepEqual(JSON.parse(storage.getItem(RECEIPT_STORAGE_KEY)), receipt);
  assert.deepEqual(createReceiptStore({ storage }).get(), receipt);
  const second = createOrderReceipt({ items: [bag] }, choices, { ...receiptOptions, id: "VTR-TEST-002" });
  store.save(second);
  assert.deepEqual(JSON.parse(storage.getItem(RECEIPT_STORAGE_KEY)), second);
  const copy = store.get();
  copy.items[0].quantity = 9;
  assert.equal(store.get().items[0].quantity, 1);
  assert.deepEqual(store.clear(), { persistent: true });
  assert.equal(store.get(), null);
  assert.equal(storage.getItem(RECEIPT_STORAGE_KEY), null);
  assert.equal(storage.getItem("unrelated"), "preserved");
});

test("preserves historical names and prices while sanitizing restored media, totals and personal fields", () => {
  const receipt = makeReceipt();
  const historical = {
    ...receipt, subtotalCents: 24690, shippingCents: 500, totalCents: 25190,
    items: receipt.items.map((item) => ({ ...item, name: "Nome da coleção anterior", unitPriceCents: 12345, lineTotalCents: 12345 })),
  };
  const unsafe = {
    ...historical, ...form, subtotalCents: 1, totalCents: 1, itemCount: 999,
    items: historical.items.map((item) => ({ ...item, image: "javascript:alert(1)", colorLabel: "bad", lineTotalCents: 1, email: form.email })),
  };
  const storage = memoryStorage({ [RECEIPT_STORAGE_KEY]: JSON.stringify(unsafe) });
  const store = createReceiptStore({ storage });
  assert.deepEqual(store.get(), historical);
  assert.deepEqual(JSON.parse(storage.getItem(RECEIPT_STORAGE_KEY)), historical);
});

test("rejects invalid historical names, amounts, quantities and duplicate variants", () => {
  const receipt = makeReceipt();
  for (const item of [
    ...[0, -1, 1.5, "100", Infinity, 100000001].map((unitPriceCents) => ({ ...receipt.items[0], unitPriceCents })),
    ...["", "<script>", "x".repeat(121), null, "bad\u0000name"].map((name) => ({ ...receipt.items[0], name })),
    ...[0, -1, 11, "1", 1.5].map((quantity) => ({ ...receipt.items[0], quantity })),
    { ...receipt.items[0], colorId: "unknown" }, { ...receipt.items[0], size: "unknown" },
  ]) {
    assert.throws(() => sanitizeReceipt({ ...receipt, items: [item] }));
  }
  for (const shippingCents of [-1, 1.5, "500", Infinity, 1000001]) {
    assert.throws(() => sanitizeReceipt({ ...receipt, shippingCents }));
  }
  assert.throws(() => sanitizeReceipt({ ...receipt, items: [receipt.items[0], receipt.items[0]] }));
  const unavailable = sanitizeReceipt({ ...receipt, items: [{ ...receipt.items[0], size: "GG" }] });
  assert.equal(unavailable.items[0].size, "GG");
});

test("keeps receipt prices and names after catalog edits and hiding a product", () => {
  const original = getProduct(shirt.productId, { includeInactive: true });
  const storage = memoryStorage();
  const store = createReceiptStore({ storage });
  const receipt = makeReceipt();
  store.save(receipt);
  try {
    assert.equal(catalogStore.updateProduct(shirt.productId, { name: "Camisa Renomeada", priceCents: 39900 }).ok, true);
    const current = createOrderReceipt({ items: [shirt] }, choices, receiptOptions);
    assert.equal(current.items[0].name, "Camisa Renomeada");
    assert.equal(current.items[0].unitPriceCents, 39900);
    assert.equal(catalogStore.updateProduct(shirt.productId, { active: false }).ok, true);
    assert.throws(() => createOrderReceipt({ items: [shirt] }, choices, receiptOptions));
    assert.deepEqual(store.get(), receipt);
    assert.deepEqual(createReceiptStore({ storage }).get(), receipt);
  } finally {
    catalogStore.updateProduct(shirt.productId, {
      name: original.name, description: original.description, priceCents: original.priceCents, active: original.active,
    });
  }
});

test("rejects corrupted stored receipts without throwing or keeping partial items", () => {
  const receipt = makeReceipt();
  const invalidReceipts = [
    null, [], {}, { ...receipt, version: 2 }, { ...receipt, items: [] },
    { ...receipt, items: [shirt, { ...bag, productId: "gone" }] },
    { ...receipt, createdAt: "2026-12-23" }, { ...receipt, id: "<img>" },
    { ...receipt, deliveryMethod: "unknown" }, { ...receipt, paymentMethod: "cash" },
  ];
  for (const raw of ["broken json", ...invalidReceipts.map((value) => JSON.stringify(value))]) {
    const storage = memoryStorage({ [RECEIPT_STORAGE_KEY]: raw });
    const store = createReceiptStore({ storage });
    assert.equal(store.get(), null);
    assert.doesNotThrow(() => store.save(receipt));
    assert.deepEqual(store.get(), receipt);
  }
});

test("invalid saves fail without overwriting a valid receipt", () => {
  const store = createReceiptStore({ storage: memoryStorage() });
  const receipt = makeReceipt();
  store.save(receipt);
  assert.throws(() => store.save({ ...receipt, items: [] }));
  assert.deepEqual(store.get(), receipt);
});

test("uses memory when storage is absent, blocked or full", () => {
  for (const storage of [null, {}, { getItem() { throw new Error("blocked"); }, setItem() {} },
    { getItem() { return null; }, setItem() { throw new Error("full"); } }]) {
    const store = createReceiptStore({ storage });
    const receipt = makeReceipt();
    assert.deepEqual(store.save(receipt), { persistent: false });
    receipt.items[0].quantity = 10;
    const copy = store.get();
    assert.equal(copy.items[0].quantity, 1);
    copy.items[0].quantity = 5;
    assert.equal(store.get().items[0].quantity, 1);
    assert.deepEqual(store.clear(), { persistent: false });
    assert.equal(store.get(), null);
  }
});

test("defaults to tab sessionStorage and handles access being blocked", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const storage = memoryStorage();
  try {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        sessionStorage: storage,
        get localStorage() { throw new Error("Receipt must not use localStorage"); },
      },
    });
    const receipt = makeReceipt();
    const store = createReceiptStore();
    assert.deepEqual(store.save(receipt), { persistent: true });
    assert.deepEqual(JSON.parse(storage.getItem(RECEIPT_STORAGE_KEY)), receipt);
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { get sessionStorage() { throw new Error("blocked"); } },
    });
    const blocked = createReceiptStore();
    assert.deepEqual(blocked.save(receipt), { persistent: false });
    assert.deepEqual(blocked.get(), receipt);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else delete globalThis.window;
  }
});

test("preserves the current receipt if later reads or writes fail", () => {
  const storage = memoryStorage();
  const store = createReceiptStore({ storage });
  const first = makeReceipt();
  store.save(first);
  storage.getItem = () => { throw new Error("blocked"); };
  assert.deepEqual(store.get(), first);
  const second = createOrderReceipt({ items: [shirt] }, choices, { ...receiptOptions, id: "VTR-TEST-002" });
  assert.deepEqual(store.save(second), { persistent: false });
  assert.deepEqual(store.get(), second);

  const anotherStorage = memoryStorage();
  const anotherStore = createReceiptStore({ storage: anotherStorage });
  anotherStore.save(first);
  anotherStorage.setItem = () => { throw new Error("full"); };
  assert.deepEqual(anotherStore.save(second), { persistent: false });
  assert.deepEqual(anotherStore.get(), second);
});

test("a failed clear keeps the receipt cleared in memory", () => {
  const storage = memoryStorage();
  const store = createReceiptStore({ storage });
  store.save(makeReceipt());
  storage.removeItem = () => { throw new Error("blocked"); };
  assert.deepEqual(store.clear(), { persistent: false });
  assert.equal(store.get(), null);
});
