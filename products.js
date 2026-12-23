import { baseProducts } from "./product-data.js";

export { baseProducts, categories } from "./product-data.js";
export const CATALOG_STORAGE_KEY = "vitrine:catalog:v1";
const editableFields = ["name", "priceCents", "description", "active"];
const serialize = (overrides) => JSON.stringify({ version: 1, overrides });
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function validateChanges(changes) {
  const errors = {};
  const values = {};
  if (!isRecord(changes)) return { errors: { form: "Informe os campos da peça que deseja editar." }, values };
  if (Object.keys(changes).some((field) => !editableFields.includes(field))) {
    errors.form = "Somente nome, preço, descrição e visibilidade podem ser editados.";
  }
  if (!Object.keys(changes).length) errors.form = "Informe ao menos um campo para editar.";
  for (const field of editableFields) {
    if (!Object.hasOwn(changes, field)) continue;
    const value = changes[field];
    if (field === "name" || field === "description") {
      const min = field === "name" ? 2 : 10;
      const max = field === "name" ? 100 : 1200;
      const text = typeof value === "string" ? (field === "name" ? value.trim().replace(/\s+/g, " ") : value.trim()) : "";
      if (typeof value !== "string" || text.length < min || text.length > max) {
        errors[field] = `${field === "name" ? "O nome" : "A descrição"} deve ter entre ${min} e ${max} caracteres.`;
      } else if (field === "name" && /[<>\u0000-\u001f\u007f]/.test(value)) {
        errors.name = "Use um nome sem <, > ou caracteres de controle.";
      } else values[field] = text;
    } else if (field === "priceCents") {
      if (!Number.isInteger(value) || value < 1 || value > 9999999) errors[field] = "Informe um preço entre R$ 0,01 e R$ 99.999,99, com até duas casas decimais.";
      else values[field] = value;
    } else if (typeof value !== "boolean") errors.active = "Informe se a peça está visível no catálogo.";
    else values.active = value;
  }
  return { errors, values };
}

function restoreOverrides(raw) {
  try {
    const saved = JSON.parse(raw);
    if (saved?.version !== 1 || !isRecord(saved.overrides)) return {};
    const overrides = {};
    for (const base of baseProducts) {
      if (!Object.hasOwn(saved.overrides, base.id) || !isRecord(saved.overrides[base.id])) continue;
      const changes = {};
      // Restore only valid editable fields; ignore forged products and catalog structure.
      for (const field of editableFields) {
        if (!Object.hasOwn(saved.overrides[base.id], field)) continue;
        const { values } = validateChanges({ [field]: saved.overrides[base.id][field] });
        if (Object.hasOwn(values, field) && values[field] !== base[field]) changes[field] = values[field];
      }
      if (Object.keys(changes).length) overrides[base.id] = changes;
    }
    return overrides;
  } catch {
    return {};
  }
}

/** Catalog changes are local to this browser; unavailable storage falls back to memory. */
export function createCatalogStore(options = {}) {
  let storage;
  try {
    storage = Object.hasOwn(options, "storage") ? options.storage : globalThis.window?.localStorage;
  } catch {
    storage = null;
  }
  const eventTarget = options.eventTarget ?? globalThis.window;
  let persistent = Boolean(storage && typeof storage.getItem === "function" && typeof storage.setItem === "function");
  let overrides = {};
  let allProducts = baseProducts;
  const listeners = new Set();

  function rebuild() {
    allProducts = baseProducts.map((base) => {
      const changes = overrides[base.id];
      if (!changes) return base;
      const priceCents = changes.priceCents ?? base.priceCents;
      return Object.freeze({ ...base, ...changes, priceCents, price: priceCents / 100 });
    });
  }

  function getSnapshot() {
    return { products: [...allProducts], persistent };
  }

  function notify() {
    const snapshot = getSnapshot();
    for (const listener of listeners) listener(snapshot);
  }

  function persist() {
    if (!persistent) return;
    try {
      storage.setItem(CATALOG_STORAGE_KEY, serialize(overrides));
    } catch {
      persistent = false;
    }
  }

  function refresh() {
    if (!persistent) return getSnapshot();
    const previous = serialize(overrides);
    try {
      const raw = storage.getItem(CATALOG_STORAGE_KEY);
      overrides = restoreOverrides(raw);
      if (previous !== serialize(overrides)) rebuild();
      if (raw !== null && raw !== serialize(overrides)) persist();
    } catch {
      persistent = false;
    }
    if (!persistent || previous !== serialize(overrides)) notify();
    return getSnapshot();
  }

  function updateProduct(id, changes) {
    const base = baseProducts.find((product) => product.id === id);
    if (!base) return { ok: false, errors: { form: "Esta peça não existe no catálogo." }, message: "Esta peça não existe no catálogo." };
    const { errors, values } = validateChanges(changes);
    if (Object.keys(errors).length) return { ok: false, errors, message: "Confira os campos indicados antes de salvar." };
    // Merge changes saved in another tab before its storage event arrives.
    refresh();
    const next = { ...overrides[id], ...values };
    for (const field of editableFields) if (next[field] === base[field]) delete next[field];
    if (Object.keys(next).length) overrides[id] = next;
    else delete overrides[id];
    rebuild();
    persist();
    notify();
    return { ok: true, message: persistent ? "Peça atualizada neste navegador." : "Peça atualizada nesta sessão. O armazenamento local está indisponível." };
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  refresh();
  eventTarget?.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== CATALOG_STORAGE_KEY) return;
    if (event.storageArea && event.storageArea !== storage) return;
    refresh();
  });
  eventTarget?.addEventListener("pageshow", () => refresh());
  return { getSnapshot, updateProduct, refresh, subscribe };
}

export const catalogStore = createCatalogStore();
let allProducts = catalogStore.getSnapshot().products;
export let products = allProducts.filter((product) => product.active);
catalogStore.subscribe((snapshot) => {
  allProducts = snapshot.products;
  products = allProducts.filter((product) => product.active);
});

export const formatPrice = (price) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(price);
export const normalize = (value) => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
export const getProduct = (id, { includeInactive = false } = {}) => (includeInactive ? allProducts : products).find((product) => product.id === id);
export function matchesSearch(product, query) {
  const text = normalize([product.name, product.label, product.material, product.keywords, ...product.colors.map((color) => color.label)].join(" "));
  return normalize(query).split(/\s+/).filter(Boolean).every((term) => text.includes(term));
}
