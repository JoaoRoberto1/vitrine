import { products, catalogStore, categories, formatPrice, matchesSearch } from "./products.js";
import { createProductCard } from "./storefront.js";

const grid = document.querySelector("#catalog-grid");
const count = document.querySelector("#catalog-count");
const chips = document.querySelector("#catalog-chips");
const categoryOptions = document.querySelector("#catalog-categories");
const searchForm = document.querySelector("#catalog-search-form");
const searchInput = document.querySelector("#catalog-search");
const priceForm = document.querySelector("#catalog-price-form");
const minInput = document.querySelector("#catalog-min-price");
const maxInput = document.querySelector("#catalog-max-price");
const priceError = document.querySelector("#catalog-price-error");
const sortInput = document.querySelector("#catalog-sort");
const resetButton = document.querySelector("#catalog-reset");
const filterToggle = document.querySelector("#catalog-filter-toggle");
const filterPanel = document.querySelector("#catalog-filters");
const mobileLayout = window.matchMedia("(max-width: 760px)");
const validSorts = ["featured", "price-asc", "price-desc", "name"];
const defaultState = () => ({ category: "all", q: "", min: null, max: null, sort: "featured" });
let state = defaultState();

function normalizePrice(value) {
  if (value === null || String(value).trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Number(number.toFixed(2)) : null;
}

function normalizeState(candidate) {
  const normalized = {
    category: categories.some(({ id }) => id === candidate.category) ? candidate.category : "all",
    q: String(candidate.q || "").trim().replace(/\s+/g, " ").slice(0, 100),
    min: normalizePrice(candidate.min),
    max: normalizePrice(candidate.max),
    sort: validSorts.includes(candidate.sort) ? candidate.sort : "featured",
  };
  if (normalized.min !== null && normalized.max !== null && normalized.min > normalized.max) {
    [normalized.min, normalized.max] = [normalized.max, normalized.min];
  }
  return normalized;
}

function stateUrl(value) {
  const url = new URL(window.location.href);
  for (const key of ["category", "q", "min", "max", "sort"]) url.searchParams.delete(key);
  if (value.category !== "all") url.searchParams.set("category", value.category);
  if (value.q) url.searchParams.set("q", value.q);
  if (value.min !== null) url.searchParams.set("min", value.min);
  if (value.max !== null) url.searchParams.set("max", value.max);
  if (value.sort !== "featured") url.searchParams.set("sort", value.sort);
  return url;
}

function readState() {
  const params = new URLSearchParams(window.location.search);
  state = normalizeState(Object.fromEntries(params));
  const url = stateUrl(state);
  if (url.href !== window.location.href) history.replaceState(null, "", url);
  render();
}

function updateState(changes, { focusResults = false } = {}) {
  state = normalizeState({ ...state, ...changes });
  const url = stateUrl(state);
  if (url.href !== window.location.href) history.pushState(null, "", url);
  render();
  if (focusResults) document.querySelector("#catalog-results-title").focus({ preventScroll: true });
}

function clearPriceError() {
  priceError.hidden = true;
  priceError.textContent = "";
  minInput.removeAttribute("aria-invalid");
  maxInput.removeAttribute("aria-invalid");
}

function showPriceError(message, input) {
  priceError.textContent = message;
  priceError.hidden = false;
  input.setAttribute("aria-invalid", "true");
  input.focus();
}

function addChip(label, changes) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "catalog-chip";
  button.setAttribute("aria-label", `Remover filtro: ${label}`);
  const text = document.createElement("span");
  text.textContent = label;
  const close = document.createElement("span");
  close.textContent = "×";
  close.setAttribute("aria-hidden", "true");
  button.append(text, close);
  button.addEventListener("click", () => updateState(changes, { focusResults: true }));
  chips.append(button);
}

function render() {
  searchInput.value = state.q;
  minInput.value = state.min ?? "";
  maxInput.value = state.max ?? "";
  sortInput.value = state.sort;
  for (const option of categoryOptions.querySelectorAll("input")) {
    option.checked = option.value === state.category;
    const total = products.filter((product) => option.value === "all" || product.category === option.value).length;
    const counter = option.parentElement.querySelector(".catalog-category-count");
    counter.textContent = total;
    counter.setAttribute("aria-label", `${total} ${total === 1 ? "peça" : "peças"}`);
  }
  clearPriceError();

  let visible = products.filter((product) =>
    (state.category === "all" || product.category === state.category) &&
    matchesSearch(product, state.q) &&
    (state.min === null || product.price >= state.min) &&
    (state.max === null || product.price <= state.max)
  );
  if (state.sort === "price-asc") visible.sort((a, b) => a.price - b.price);
  if (state.sort === "price-desc") visible.sort((a, b) => b.price - a.price);
  if (state.sort === "name") visible.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  grid.replaceChildren(...visible.map(createProductCard));
  count.textContent = `${visible.length} ${visible.length === 1 ? "peça" : "peças"}`;
  document.querySelector("#catalog-empty").hidden = visible.length > 0;
  grid.hidden = visible.length === 0;
  const endnote = document.querySelector("#catalog-endnote");
  endnote.hidden = visible.length === 0;
  endnote.firstChild.textContent = visible.length === products.length ? "Você viu toda a seleção." : "Essas são as peças que combinam com a sua busca.";

  chips.replaceChildren();
  if (state.category !== "all") addChip(categories.find(({ id }) => id === state.category).label, { category: "all" });
  if (state.q) addChip(`Busca: ${state.q}`, { q: "" });
  if (state.min !== null) addChip(`A partir de ${formatPrice(state.min)}`, { min: null });
  if (state.max !== null) addChip(`Até ${formatPrice(state.max)}`, { max: null });
  const activeCount = chips.childElementCount;
  chips.hidden = activeCount === 0;
  const badge = document.querySelector("#catalog-filter-badge");
  badge.textContent = activeCount;
  badge.hidden = activeCount === 0;
}

for (const category of categories) {
  const label = document.createElement("label");
  label.className = "catalog-category";
  const input = document.createElement("input");
  Object.assign(input, { type: "radio", name: "category", value: category.id });
  input.addEventListener("change", () => updateState({ category: input.value }));
  const text = document.createElement("span");
  text.textContent = category.label;
  const total = document.createElement("span");
  total.className = "catalog-category-count";
  const categoryCount = products.filter((product) => category.id === "all" || product.category === category.id).length;
  total.textContent = categoryCount;
  total.setAttribute("aria-label", `${categoryCount} ${categoryCount === 1 ? "peça" : "peças"}`);
  label.append(input, text, total);
  categoryOptions.append(label);
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  updateState({ q: searchInput.value });
});
searchInput.addEventListener("input", () => {
  if (!searchInput.value && state.q) updateState({ q: "" });
});

priceForm.addEventListener("submit", (event) => {
  event.preventDefault();
  clearPriceError();
  for (const input of [minInput, maxInput]) {
    const value = input.value.trim();
    if (input.validity.badInput || (value && !Number.isFinite(Number(value)))) {
      showPriceError("Digite um preço válido para continuar.", input);
      return;
    }
    if (value && Number(value) < 0) {
      showPriceError("O preço deve ser igual ou maior que zero.", input);
      return;
    }
    if (input.validity.stepMismatch) {
      showPriceError("Use no máximo duas casas decimais no preço.", input);
      return;
    }
  }
  const min = normalizePrice(minInput.value);
  const max = normalizePrice(maxInput.value);
  if (min !== null && max !== null && min > max) {
    showPriceError("O preço máximo deve ser igual ou maior que o mínimo.", maxInput);
    return;
  }
  updateState({ min, max });
});

sortInput.addEventListener("change", () => updateState({ sort: sortInput.value }));
resetButton.addEventListener("click", () => updateState(defaultState()));
document.querySelector("#catalog-empty-reset").addEventListener("click", () => updateState(defaultState(), { focusResults: true }));

function setFiltersOpen(open, { returnFocus = false } = {}) {
  filterPanel.classList.toggle("is-open", open);
  filterToggle.setAttribute("aria-expanded", String(open));
  if (returnFocus) filterToggle.focus({ preventScroll: true });
}

filterToggle.addEventListener("click", () => setFiltersOpen(filterToggle.getAttribute("aria-expanded") !== "true"));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mobileLayout.matches && filterPanel.classList.contains("is-open") && !document.querySelector("dialog[open]")) {
    setFiltersOpen(false, { returnFocus: true });
  }
});
mobileLayout.addEventListener("change", () => setFiltersOpen(false));
window.addEventListener("popstate", readState);
catalogStore.subscribe(render);
readState();
