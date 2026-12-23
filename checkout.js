import { getProduct } from "./products.js";
import { MAX_ITEM_QUANTITY } from "./cart-store.js";

export const RECEIPT_STORAGE_KEY = "vitrine:receipt:v1";
export const DELIVERY_OPTIONS = Object.freeze([
  Object.freeze({ id: "standard", label: "Entrega padrão", estimate: "5 a 8 dias úteis", priceCents: 1990 }),
  Object.freeze({ id: "express", label: "Entrega expressa", estimate: "2 a 4 dias úteis", priceCents: 3490 }),
]);
export const PAYMENT_METHODS = Object.freeze([
  Object.freeze({ id: "pix", label: "Pix" }),
  Object.freeze({ id: "card", label: "Cartão de crédito" }),
]);
export const BRAZIL_STATES = Object.freeze([
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
]);

const isRecord = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));
const normalizeText = (value) => typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
const copyReceipt = (receipt) => receipt ? { ...receipt, items: receipt.items.map((item) => ({ ...item })) } : null;

function requireDelivery(id) {
  const method = DELIVERY_OPTIONS.find((option) => option.id === id);
  if (!method) throw new TypeError("Selecione uma opção de entrega válida.");
  return method;
}

function requirePayment(id) {
  if (!PAYMENT_METHODS.some((option) => option.id === id)) {
    throw new TypeError("Selecione uma forma de pagamento válida.");
  }
}

/** Values are in cents; a cart snapshot supplies the item count and subtotal. */
export function calculateTotals(snapshot, deliveryMethod) {
  const delivery = requireDelivery(deliveryMethod);
  const { subtotalCents, itemCount } = snapshot ?? {};
  if (!Number.isSafeInteger(subtotalCents) || subtotalCents < 0 || !Number.isSafeInteger(itemCount) || itemCount < 0
    || (itemCount === 0) !== (subtotalCents === 0)) {
    throw new TypeError("Não foi possível calcular os valores da sacola.");
  }
  const shippingCents = itemCount === 0 || (delivery.id === "standard" && subtotalCents >= 49900)
    ? 0 : delivery.priceCents;
  const totalCents = subtotalCents + shippingCents;
  if (!Number.isSafeInteger(totalCents)) throw new TypeError("O total da sacola é inválido.");
  return { subtotalCents, shippingCents, totalCents, itemCount };
}

/** Contact and address values are used only to validate this demonstration form. */
export function validateCheckout(fields) {
  const input = isRecord(fields) ? fields : {};
  const values = Object.fromEntries([
    "fullName", "email", "postalCode", "street", "number", "complement", "district", "city", "state",
    "deliveryMethod", "paymentMethod",
  ].map((key) => [key, normalizeText(input[key])]));
  values.email = values.email.toLowerCase();
  values.state = values.state.toUpperCase();
  const postalCodeInput = values.postalCode;
  values.postalCode = values.postalCode.replace(/[\s-]/g, "");
  const errors = {};

  if (values.fullName.length < 3 || values.fullName.length > 100 || !/\S+\s+\S+/.test(values.fullName)
    || !/\p{L}/u.test(values.fullName) || /[<>\u0000-\u001f\u007f]/.test(values.fullName)) {
    errors.fullName = "Informe seu nome e sobrenome, com até 100 caracteres.";
  }
  if (values.email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(values.email)) {
    errors.email = "Informe um e-mail válido.";
  }
  if (!/^[\d\s-]+$/.test(postalCodeInput) || !/^\d{8}$/.test(values.postalCode)) {
    errors.postalCode = "Informe um CEP com 8 dígitos.";
  }
  const boundedFields = [
    ["street", 2, 150, "Informe a rua ou avenida, com até 150 caracteres."],
    ["number", 1, 20, "Informe o número ou s/n, com até 20 caracteres."],
    ["complement", 0, 100, "Use até 100 caracteres no complemento."],
    ["district", 2, 100, "Informe o bairro, com até 100 caracteres."],
    ["city", 2, 100, "Informe a cidade, com até 100 caracteres."],
  ];
  for (const [key, min, max, message] of boundedFields) {
    if (values[key].length < min || values[key].length > max || /[<>\u0000-\u001f\u007f]/.test(values[key])) {
      errors[key] = message;
    }
  }
  if (!BRAZIL_STATES.includes(values.state)) errors.state = "Selecione um estado válido.";
  if (!DELIVERY_OPTIONS.some((option) => option.id === values.deliveryMethod)) {
    errors.deliveryMethod = "Selecione uma opção de entrega.";
  }
  if (!PAYMENT_METHODS.some((option) => option.id === values.paymentMethod)) {
    errors.paymentMethod = "Selecione uma forma de pagamento.";
  }
  return { ok: Object.keys(errors).length === 0, values, errors };
}

function resolveItems(snapshot) {
  if (!isRecord(snapshot) || !Array.isArray(snapshot.items) || snapshot.items.length === 0 || snapshot.items.length > 100) {
    throw new TypeError("Adicione uma peça à sacola antes de concluir a demonstração.");
  }
  const variants = new Set();
  return snapshot.items.map((item) => {
    if (!isRecord(item)) throw new TypeError("A sacola contém uma peça inválida.");
    const product = getProduct(item.productId);
    const color = product?.colors.find((option) => option.id === item.colorId);
    if (!product || !color || !product.sizes.includes(item.size) || color.unavailableSizes?.includes(item.size)) {
      throw new TypeError("A sacola contém uma combinação indisponível. Revise suas peças.");
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_ITEM_QUANTITY) {
      throw new TypeError(`Escolha de 1 a ${MAX_ITEM_QUANTITY} unidades de cada combinação.`);
    }
    const key = JSON.stringify([product.id, color.id, item.size]);
    if (variants.has(key)) throw new TypeError("A sacola contém uma combinação repetida. Revise suas peças.");
    variants.add(key);
    const unitPriceCents = Math.round(product.price * 100);
    return {
      productId: product.id, colorId: color.id, size: item.size, quantity: item.quantity,
      name: product.name, colorLabel: color.label, image: color.image || product.image,
      unitPriceCents, lineTotalCents: unitPriceCents * item.quantity,
    };
  });
}

function requireReceiptId(id) {
  if (typeof id !== "string" || id.length > 64 || !/^VTR-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(id)) {
    throw new TypeError("O identificador da demonstração é inválido.");
  }
  return id;
}

/** The receipt intentionally contains no contact, address or card information. */
export function createOrderReceipt(snapshot, choices, options = {}) {
  const items = resolveItems(snapshot);
  const deliveryMethod = choices?.deliveryMethod;
  const paymentMethod = choices?.paymentMethod;
  requirePayment(paymentMethod);
  const totals = calculateTotals({
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    subtotalCents: items.reduce((total, item) => total + item.lineTotalCents, 0),
  }, deliveryMethod);
  const now = typeof options.now === "function" ? options.now() : (options.now ?? new Date());
  if (!(now instanceof Date) && typeof now !== "string" && typeof now !== "number") {
    throw new TypeError("A data da demonstração é inválida.");
  }
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) throw new TypeError("A data da demonstração é inválida.");
  const generatedId = `VTR-${date.getTime().toString(36)}-${Math.random().toString(36).slice(2, 10).padEnd(8, "0")}`.toUpperCase();
  const id = requireReceiptId(options.id ?? generatedId);
  return { version: 1, id, createdAt: date.toISOString(), items, ...totals, deliveryMethod, paymentMethod };
}

/** Restore the original sale values while resolving media from our known catalog. */
export function sanitizeReceipt(receipt) {
  if (!isRecord(receipt) || receipt.version !== 1 || typeof receipt.createdAt !== "string") {
    throw new TypeError("O comprovante da demonstração é inválido.");
  }
  requireReceiptId(receipt.id);
  const createdAt = new Date(receipt.createdAt);
  if (!Number.isFinite(createdAt.getTime()) || createdAt.toISOString() !== receipt.createdAt) {
    throw new TypeError("A data da demonstração é inválida.");
  }
  requireDelivery(receipt.deliveryMethod);
  requirePayment(receipt.paymentMethod);
  if (!Array.isArray(receipt.items) || receipt.items.length === 0 || receipt.items.length > 100) {
    throw new TypeError("O comprovante não contém peças válidas.");
  }
  const variants = new Set();
  const items = receipt.items.map((item) => {
    if (!isRecord(item)) throw new TypeError("O comprovante contém uma peça inválida.");
    const product = getProduct(item.productId, { includeInactive: true });
    const color = product?.colors.find((option) => option.id === item.colorId);
    // A sale remains visible if this piece or size becomes unavailable later.
    if (!product || !color || !product.sizes.includes(item.size)) {
      throw new TypeError("O comprovante contém uma combinação desconhecida.");
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_ITEM_QUANTITY
      || !Number.isSafeInteger(item.unitPriceCents) || item.unitPriceCents < 1 || item.unitPriceCents > 100000000) {
      throw new TypeError("O comprovante contém quantidade ou preço inválido.");
    }
    const name = normalizeText(item.name);
    if (!name || name.length > 120 || /[<>\u0000-\u001f\u007f]/.test(name)) {
      throw new TypeError("O nome da peça no comprovante é inválido.");
    }
    const key = JSON.stringify([product.id, color.id, item.size]);
    if (variants.has(key)) throw new TypeError("O comprovante contém uma combinação repetida.");
    variants.add(key);
    return {
      productId: product.id, colorId: color.id, size: item.size, quantity: item.quantity,
      name, colorLabel: color.label, image: color.image || product.image,
      unitPriceCents: item.unitPriceCents, lineTotalCents: item.unitPriceCents * item.quantity,
    };
  });
  if (!Number.isSafeInteger(receipt.shippingCents) || receipt.shippingCents < 0 || receipt.shippingCents > 1000000) {
    throw new TypeError("O frete do comprovante é inválido.");
  }
  const subtotalCents = items.reduce((total, item) => total + item.lineTotalCents, 0);
  return {
    version: 1, id: receipt.id, createdAt: receipt.createdAt, items,
    subtotalCents, shippingCents: receipt.shippingCents, totalCents: subtotalCents + receipt.shippingCents,
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    deliveryMethod: receipt.deliveryMethod, paymentMethod: receipt.paymentMethod,
  };
}

/** Keep only the most recent receipt in this tab, with an in-memory fallback. */
export function createReceiptStore(options = {}) {
  let storage;
  try {
    storage = Object.hasOwn(options, "storage") ? options.storage : globalThis.window?.sessionStorage;
  } catch {
    storage = null;
  }
  let persistent = Boolean(storage && typeof storage.getItem === "function" && typeof storage.setItem === "function");
  let receipt = null;

  function persist() {
    if (!persistent) return;
    try {
      if (receipt) storage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(receipt));
      else if (typeof storage.removeItem === "function") storage.removeItem(RECEIPT_STORAGE_KEY);
      else storage.setItem(RECEIPT_STORAGE_KEY, "null");
    } catch {
      persistent = false;
    }
  }

  function get() {
    if (!persistent) return copyReceipt(receipt);
    let raw;
    try {
      raw = storage.getItem(RECEIPT_STORAGE_KEY);
    } catch {
      persistent = false;
      return copyReceipt(receipt);
    }
    try {
      receipt = raw === null ? null : sanitizeReceipt(JSON.parse(raw));
    } catch {
      receipt = null;
    }
    // Strip private/extra fields; preserve the sale's prices and product names.
    if (raw !== null && raw !== JSON.stringify(receipt)) persist();
    return copyReceipt(receipt);
  }

  function save(input) {
    receipt = sanitizeReceipt(input);
    persist();
    return { persistent };
  }

  function clear() {
    receipt = null;
    persist();
    return { persistent };
  }

  get();
  return { save, get, clear, get persistent() { return persistent; } };
}

export const receiptStore = createReceiptStore();
