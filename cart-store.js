import { catalogStore as defaultCatalogStore } from "./products.js";

export const MAX_ITEM_QUANTITY = 10;
export const CART_STORAGE_KEY = "vitrine:cart:v1";

const variantKey = ({ productId, colorId, size }) => JSON.stringify([productId, colorId, size]);
const serialize = (items) => JSON.stringify({ version: 1, items });
const failure = (code, message) => ({ ok: false, code, message });

function validateItem(item, getProduct) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return failure("invalid_item", "Não foi possível identificar esta peça.");
  }

  const product = getProduct(item.productId);
  if (!product) return failure("invalid_product", "Esta peça não está mais no catálogo.");
  const color = product.colors.find((option) => option.id === item.colorId);
  if (!color) return failure("invalid_color", "Selecione uma cor disponível para esta peça.");
  if (!product.sizes.includes(item.size)) {
    return failure("invalid_size", "Selecione um tamanho disponível para esta peça.");
  }
  if (color.unavailableSizes?.includes(item.size)) {
    return failure("unavailable_variant", "Esta combinação de cor e tamanho está indisponível.");
  }
  if (!Number.isInteger(item.quantity) || item.quantity < 1) {
    return failure("invalid_quantity", "A quantidade deve ser um número inteiro a partir de 1.");
  }
  if (item.quantity > MAX_ITEM_QUANTITY) {
    return failure("quantity_limit", `Você pode escolher até ${MAX_ITEM_QUANTITY} unidades de cada combinação.`);
  }

  return {
    ok: true,
    item: { productId: product.id, colorId: color.id, size: item.size, quantity: item.quantity },
  };
}

function restoreItems(raw, getProduct) {
  if (raw === null) return [];
  try {
    const saved = JSON.parse(raw);
    if (saved?.version !== 1 || !Array.isArray(saved.items)) return [];

    const variants = new Map();
    for (const entry of saved.items) {
      const result = validateItem(entry, getProduct);
      if (!result.ok) continue;
      const key = variantKey(result.item);
      const existing = variants.get(key);
      if (existing) {
        existing.quantity = Math.min(MAX_ITEM_QUANTITY, existing.quantity + result.item.quantity);
      } else {
        variants.set(key, result.item);
      }
    }
    return [...variants.values()];
  } catch {
    return [];
  }
}

/** The store works without a browser when storage and an EventTarget are injected. */
export function createCartStore(options = {}) {
  let storage;
  try {
    storage = Object.hasOwn(options, "storage") ? options.storage : globalThis.window?.localStorage;
  } catch {
    storage = null;
  }

  let persistent = Boolean(storage && typeof storage.getItem === "function" && typeof storage.setItem === "function");
  let items = [];
  const listeners = new Set();
  const eventTarget = options.eventTarget ?? globalThis.window;
  const catalogStore = options.catalogStore ?? defaultCatalogStore;
  const getProduct = (id) => catalogStore.getSnapshot().products.find((product) => product.id === id && product.active);

  function getSnapshot() {
    const resolvedItems = items.flatMap((item) => {
      const product = getProduct(item.productId);
      if (!product) return [];
      const color = product.colors.find((option) => option.id === item.colorId);
      if (!color) return [];
      const unitPriceCents = product.priceCents;
      return [{
        ...item,
        key: variantKey(item),
        product,
        color,
        unitPriceCents,
        lineTotalCents: unitPriceCents * item.quantity,
      }];
    });
    return {
      items: resolvedItems,
      itemCount: resolvedItems.reduce((total, item) => total + item.quantity, 0),
      subtotalCents: resolvedItems.reduce((total, item) => total + item.lineTotalCents, 0),
      persistent,
    };
  }

  function notify() {
    const snapshot = getSnapshot();
    for (const listener of listeners) listener(snapshot);
  }

  function persist() {
    if (!persistent) return;
    try {
      storage.setItem(CART_STORAGE_KEY, serialize(items));
    } catch {
      // Keep this session's selections if storage is disabled or full.
      persistent = false;
    }
  }

  function refreshCart({ notifyChanges = true } = {}) {
    const previous = serialize(items);
    if (!persistent) {
      items = restoreItems(previous, getProduct);
      if (notifyChanges && previous !== serialize(items)) notify();
      return getSnapshot();
    }
    try {
      const raw = storage.getItem(CART_STORAGE_KEY);
      items = restoreItems(raw, getProduct);
      // Remove stale variants and extra saved fields, without touching other keys.
      if (raw !== null && raw !== serialize(items)) persist();
    } catch {
      persistent = false;
      items = restoreItems(previous, getProduct);
    }
    if (notifyChanges && (!persistent || previous !== serialize(items))) notify();
    return getSnapshot();
  }

  function refresh() {
    catalogStore.refresh();
    return refreshCart();
  }

  function addItem(input) {
    // Read the catalog before validating a variant or accepting a revised price.
    refresh();
    const result = validateItem(input && { ...input, quantity: input.quantity === undefined ? 1 : input.quantity }, getProduct);
    if (!result.ok) return result;

    const key = variantKey(result.item);
    const existing = items.find((item) => variantKey(item) === key);
    if (existing && existing.quantity + result.item.quantity > MAX_ITEM_QUANTITY) {
      return failure("quantity_limit", `Você pode escolher até ${MAX_ITEM_QUANTITY} unidades de cada combinação.`);
    }
    if (existing) existing.quantity += result.item.quantity;
    else items.push(result.item);
    persist();
    notify();
    return { ok: true, code: "added" };
  }

  function setQuantity(key, quantity) {
    refresh();
    const existing = items.find((item) => variantKey(item) === key);
    if (!existing) return failure("not_found", "Esta peça não está mais na sua sacola.");
    const result = validateItem({ ...existing, quantity }, getProduct);
    if (!result.ok) return result;
    if (existing.quantity === quantity) return { ok: true, code: "updated" };
    existing.quantity = quantity;
    persist();
    notify();
    return { ok: true, code: "updated" };
  }

  function removeItem(key) {
    refresh();
    const index = items.findIndex((item) => variantKey(item) === key);
    if (index === -1) return failure("not_found", "Esta peça não está mais na sua sacola.");
    const [removed] = items.splice(index, 1);
    persist();
    notify();
    return { ok: true, code: "removed", item: { ...removed } };
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function completeCheckout(expectedItems) {
    refresh();
    const reviewedFields = ({ productId, colorId, size, quantity, unitPriceCents }) => ({ productId, colorId, size, quantity, unitPriceCents });
    const expected = Array.isArray(expectedItems) && expectedItems.every((item) => item && typeof item === "object")
      ? expectedItems.map(reviewedFields)
      : [];
    const current = getSnapshot().items.map(reviewedFields);
    if (!current.length || serialize(current) !== serialize(expected)) {
      return failure("cart_changed", "Seu carrinho mudou. Confira o resumo atualizado antes de confirmar.");
    }
    items = [];
    persist();
    notify();
    return { ok: true, code: "completed", persistent };
  }

  refresh();
  catalogStore.subscribe(() => {
    // A catalog edit can change prices/names without changing saved variant data.
    refreshCart({ notifyChanges: false });
    notify();
  });
  eventTarget?.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== CART_STORAGE_KEY) return;
    if (event.storageArea && event.storageArea !== storage) return;
    refresh();
  });
  eventTarget?.addEventListener("pageshow", () => refresh());

  return { getSnapshot, addItem, setQuantity, removeItem, subscribe, refresh, completeCheckout };
}

export const cart = createCartStore();
