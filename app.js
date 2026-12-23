import { products, catalogStore, formatPrice, matchesSearch } from "./products.js";
import { createProductCard } from "./storefront.js";
import { cart } from "./cart-store.js";

const footerNav = document.querySelector(".footer-top nav");
if (footerNav && !footerNav.querySelector('a[href="./admin.html"]')) {
  const adminLink = document.createElement("a");
  adminLink.href = "./admin.html";
  adminLink.textContent = "Painel demonstrativo";
  footerNav.append(adminLink);
}

const cartLink = document.createElement("a");
cartLink.href = "./carrinho.html";
cartLink.className = "cart-link";
if (location.pathname.endsWith("/carrinho.html")) cartLink.setAttribute("aria-current", "page");
const bagIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
for (const [name, value] of Object.entries({ width: "22", height: "22", viewBox: "0 0 24 24", fill: "none", "aria-hidden": "true" })) bagIcon.setAttribute(name, value);
const bagPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
bagPath.setAttribute("d", "M5 7h14l1 13H4L5 7ZM9 8V6a3 3 0 0 1 6 0v2");
bagPath.setAttribute("stroke", "currentColor");
bagPath.setAttribute("stroke-width", "1.5");
bagPath.setAttribute("stroke-linejoin", "round");
bagIcon.append(bagPath);
const cartLabel = document.createElement("span");
cartLabel.className = "cart-link-label";
cartLabel.textContent = "Carrinho";
const cartCount = document.createElement("span");
cartCount.className = "cart-count";
cartCount.setAttribute("aria-hidden", "true");
cartLink.append(bagIcon, cartLabel, cartCount);
document.querySelector(".header-actions").append(cartLink);
function updateCartLink(snapshot) {
  cartCount.textContent = snapshot.itemCount > 99 ? "99+" : String(snapshot.itemCount);
  cartLink.setAttribute("aria-label", `Carrinho, ${snapshot.itemCount} ${snapshot.itemCount === 1 ? "item" : "itens"}`);
}
updateCartLink(cart.getSnapshot());
cart.subscribe(updateCartLink);

const menuButton = document.querySelector(".menu-toggle");
const menu = document.querySelector(".main-nav");
const searchDialog = document.querySelector("#search-dialog");
const searchInput = document.querySelector("#search-input");
const searchResults = document.querySelector("#search-results");
const searchCount = document.querySelector("#search-count");
let searchOpener = null;

function closeMenu() {
  menu.classList.remove("is-open");
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Abrir menu");
}

menuButton.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") !== "true";
  menu.classList.toggle("is-open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
});
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menuButton.focus();
  }
});
menu.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
window.matchMedia("(min-width: 601px)").addEventListener("change", closeMenu);

const homeGrid = document.querySelector("#product-grid");
let homeCategory = "all";
function renderHome() {
  if (!homeGrid) return;
  // Keep two active featured pieces, with the selected category filter applied.
  const featured = products.slice(0, 2);
  homeGrid.replaceChildren(...featured.map(createProductCard));
  let count = 0;
  homeGrid.querySelectorAll(".product-card").forEach((card) => {
    card.hidden = homeCategory !== "all" && card.dataset.category !== homeCategory;
    if (!card.hidden) count += 1;
  });
  document.querySelector("#collection-count").textContent = count === 1 ? "1 peça selecionada" : `${count} peças selecionadas`;
}
if (homeGrid) {
  renderHome();
  document.querySelectorAll(".category-filter").forEach((button) => {
    button.addEventListener("click", () => {
      homeCategory = button.dataset.category;
      document.querySelectorAll(".category-filter").forEach((filter) => {
        const active = filter === button;
        filter.classList.toggle("is-active", active);
        filter.setAttribute("aria-pressed", String(active));
      });
      renderHome();
    });
  });
}

catalogStore.subscribe(() => {
  renderHome();
  if (searchDialog.open) renderSearch();
});

function renderSearch() {
  const matches = products.filter((product) => matchesSearch(product, searchInput.value));
  searchResults.replaceChildren();
  searchCount.textContent = matches.length === 1 ? "1 peça encontrada" : `${matches.length} peças encontradas`;
  if (!matches.length) {
    const empty = document.createElement("p");
    empty.className = "empty-search";
    empty.append("Ainda não encontramos uma peça com essa busca. ");
    const reset = document.createElement("button");
    reset.type = "button";
    reset.textContent = "Ver todas as peças";
    reset.addEventListener("click", () => { searchInput.value = ""; renderSearch(); searchInput.focus(); });
    empty.append(reset);
    searchResults.append(empty);
  }
  matches.forEach((product) => {
    const link = document.createElement("a");
    link.href = `./produto.html?id=${encodeURIComponent(product.id)}`;
    link.className = "search-result";
    link.setAttribute("aria-label", `Conhecer ${product.name}, ${formatPrice(product.price)}`);
    const image = document.createElement("img");
    Object.assign(image, { src: product.image, alt: "", width: 75, height: 94, loading: "lazy" });
    const copy = document.createElement("span");
    const name = document.createElement("span");
    name.className = "search-result-name";
    name.textContent = product.name;
    const price = document.createElement("span");
    price.className = "search-result-price";
    price.textContent = formatPrice(product.price);
    copy.append(name, price);
    link.append(image, copy);
    searchResults.append(link);
  });
  const catalogLink = document.createElement("a");
  catalogLink.className = "search-catalog-link text-link";
  const query = searchInput.value.trim();
  catalogLink.href = query ? `./catalogo.html?q=${encodeURIComponent(query)}` : "./catalogo.html";
  catalogLink.textContent = query ? "Ver esta busca no catálogo" : "Explorar toda a coleção";
  searchResults.append(catalogLink);
}

document.querySelector(".search-toggle").addEventListener("click", () => {
  searchOpener = document.activeElement;
  searchInput.value = "";
  renderSearch();
  closeMenu();
  searchDialog.showModal();
  document.body.classList.add("has-dialog");
  searchInput.focus();
});
searchInput.addEventListener("input", renderSearch);
searchDialog.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.preventDefault();
  event.stopPropagation();
  searchDialog.close();
});
searchDialog.querySelectorAll(".close-dialog").forEach((button) => button.addEventListener("click", () => searchDialog.close()));
searchDialog.addEventListener("click", (event) => {
  if (event.target !== searchDialog) return;
  const bounds = searchDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) searchDialog.close();
});
searchDialog.addEventListener("close", () => {
  if (!document.querySelector("dialog[open]")) document.body.classList.remove("has-dialog");
  if (searchOpener?.isConnected) searchOpener.focus({ preventScroll: true });
  searchOpener = null;
});
