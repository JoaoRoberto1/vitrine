import { sanitizeReceipt } from "./checkout.js";
import { createExampleOrders } from "./order-fixtures.js";

export const ORDER_STORAGE_KEY = "vitrine:orders:v1";
export const ORDER_STATUSES = Object.freeze([
  Object.freeze({ id: "new", label: "Novo" }),
  Object.freeze({ id: "preparing", label: "Em preparação" }),
  Object.freeze({ id: "shipped", label: "Enviado" }),
  Object.freeze({ id: "delivered", label: "Concluído" }),
  Object.freeze({ id: "cancelled", label: "Cancelado" }),
]);

const nextStatuses = Object.freeze({
  new: Object.freeze(["preparing", "cancelled"]),
  preparing: Object.freeze(["shipped", "cancelled"]),
  shipped: Object.freeze(["delivered"]),
  delivered: Object.freeze([]), cancelled: Object.freeze([]),
});
const copyOrder = (order) => ({ ...order, items: order.items.map((item) => ({ ...item })) });
const serialize = (orders) => JSON.stringify({ version: 1, orders });
const newestFirst = (orders) => orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)).slice(0, 200);
const failure = (message) => ({ ok: false, message });

export function getAllowedNextStatuses(current) {
  return Object.hasOwn(nextStatuses, current) ? [...nextStatuses[current]] : [];
}

function sanitizeOrder(input) {
  const receipt = sanitizeReceipt(input);
  if (!ORDER_STATUSES.some(({ id }) => id === input.status) || !["example", "checkout"].includes(input.source)) {
    throw new TypeError("O status ou a origem do pedido é inválido.");
  }
  const updatedAt = new Date(input.updatedAt);
  if (typeof input.updatedAt !== "string" || !Number.isFinite(updatedAt.getTime())
    || updatedAt.toISOString() !== input.updatedAt || updatedAt < new Date(receipt.createdAt)) {
    throw new TypeError("A data de atualização do pedido é inválida.");
  }
  return { ...receipt, status: input.status, source: input.source, updatedAt: input.updatedAt };
}

function restoreOrders(raw) {
  try {
    const saved = JSON.parse(raw);
    if (saved?.version !== 1 || !Array.isArray(saved.orders)) return [];
    const orders = new Map();
    for (const input of saved.orders) {
      try {
        const order = sanitizeOrder(input);
        if (!orders.has(order.id)) orders.set(order.id, order);
      } catch {
        // Discard a corrupt record without losing the remaining history.
      }
    }
    return newestFirst([...orders.values()]);
  } catch {
    return [];
  }
}

/** Local demonstration history; no customer, address or payment credentials. */
export function createOrderStore(options = {}) {
  let storage;
  try {
    storage = Object.hasOwn(options, "storage") ? options.storage : globalThis.window?.localStorage;
  } catch {
    storage = null;
  }
  let persistent = Boolean(storage && typeof storage.getItem === "function" && typeof storage.setItem === "function");
  const eventTarget = Object.hasOwn(options, "eventTarget") ? options.eventTarget : globalThis.window;
  const listeners = new Set();
  let orders = [];
  let initialized = false;

  function currentDate() {
    const date = new Date(typeof options.now === "function" ? options.now() : (options.now ?? new Date()));
    if (!Number.isFinite(date.getTime())) throw new TypeError("A data do pedido é inválida.");
    return date;
  }

  function getSnapshot() {
    return { orders: orders.map(copyOrder), persistent };
  }

  function notify() {
    for (const listener of listeners) listener(getSnapshot());
  }

  function persist() {
    if (!persistent) return;
    try {
      storage.setItem(ORDER_STORAGE_KEY, serialize(orders));
    } catch {
      persistent = false;
    }
  }

  function refresh() {
    const previous = serialize(orders);
    const wasPersistent = persistent;
    if (!persistent) {
      if (!initialized && options.seed !== false) orders = createExampleOrders(currentDate()).map(sanitizeOrder);
      initialized = true;
      return getSnapshot();
    }
    try {
      const raw = storage.getItem(ORDER_STORAGE_KEY);
      orders = raw === null && !initialized && options.seed !== false
        ? createExampleOrders(currentDate()).map(sanitizeOrder) : restoreOrders(raw);
      initialized = true;
      // Persist an empty history too, so examples do not reappear on reload.
      if (raw !== serialize(orders)) persist();
    } catch {
      initialized = true;
      persistent = false;
    }
    if (previous !== serialize(orders) || wasPersistent !== persistent) notify();
    return getSnapshot();
  }

  function addOrder(input) {
    let receipt;
    try {
      receipt = sanitizeReceipt(input);
    } catch (error) {
      return { ...failure(error.message), persistent };
    }
    refresh();
    if (orders.some((order) => order.id === receipt.id)) return { ok: true, persistent };
    let updatedAt;
    try {
      updatedAt = new Date(Math.max(currentDate().getTime(), new Date(receipt.createdAt).getTime())).toISOString();
    } catch (error) {
      return { ...failure(error.message), persistent };
    }
    orders = newestFirst([...orders, { ...receipt, status: "new", source: "checkout", updatedAt }]);
    persist();
    notify();
    return { ok: true, persistent };
  }

  function updateStatus(id, status) {
    refresh();
    const order = orders.find((entry) => entry.id === id);
    if (!order) return failure("Este pedido não foi encontrado.");
    if (!getAllowedNextStatuses(order.status).includes(status)) {
      return failure("Esta mudança de status não está disponível para o pedido.");
    }
    let updatedAt;
    try {
      updatedAt = new Date(Math.max(currentDate().getTime(), new Date(order.updatedAt).getTime())).toISOString();
    } catch (error) {
      return failure(error.message);
    }
    orders = orders.map((entry) => entry.id === id ? { ...entry, status, updatedAt } : entry);
    persist();
    notify();
    return { ok: true };
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  refresh();
  eventTarget?.addEventListener?.("storage", (event) => {
    if (event.key !== null && event.key !== ORDER_STORAGE_KEY) return;
    if (event.storageArea && event.storageArea !== storage) return;
    refresh();
  });
  eventTarget?.addEventListener?.("pageshow", () => refresh());

  return { getSnapshot, addOrder, updateStatus, refresh, subscribe };
}

export const orderStore = createOrderStore();
