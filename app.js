const products = [
  {
    id: "linen-shirt", name: "Camisa Linho Essencial", category: "clothing", label: "Roupas",
    color: "Marfim", material: "Linho", price: "R$ 249,00", image: "./assets/images/linen-shirt.png",
    alt: "Camisa de linho marfim de manga longa, vista de frente.",
    description: "Modelagem solta, textura natural e uma silhueta que combina com diferentes momentos. Use aberta sobre uma regata ou com a alfaiataria que já faz parte da sua história.",
    keywords: "camisa blusa roupas roupa linho marfim manga longa essencial",
  },
  {
    id: "leather-bag", name: "Bolsa Forma", category: "accessories", label: "Acessórios",
    color: "Chocolate", material: "Couro", price: "R$ 329,00", image: "./assets/images/leather-bag.png",
    alt: "Bolsa estruturada marrom chocolate, com alça curta e tiracolo.",
    description: "Linhas definidas, um tom acolhedor e espaço para levar o que importa. A alça de mão e a tiracolo permitem compor o look do seu jeito.",
    keywords: "bolsa couro forma chocolate marrom acessorio acessorios tiracolo",
  },
];

const menuButton = document.querySelector(".menu-toggle");
const menu = document.querySelector(".main-nav");
const searchDialog = document.querySelector("#search-dialog");
const productDialog = document.querySelector("#product-dialog");
const searchInput = document.querySelector("#search-input");
const searchResults = document.querySelector("#search-results");
const searchCount = document.querySelector("#search-count");
const collectionCount = document.querySelector("#collection-count");
const dialogs = [searchDialog, productDialog];
let returnFocus = null;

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

window.matchMedia("(min-width: 601px)").addEventListener("change", closeMenu);

function filterProducts(category) {
  let count = 0;
  document.querySelectorAll(".product-card").forEach((card) => {
    const visible = category === "all" || category === card.dataset.category;
    card.hidden = !visible;
    if (visible) count += 1;
  });
  document.querySelectorAll(".category-filter").forEach((button) => {
    const selected = button.dataset.category === category;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  collectionCount.textContent = count === 1 ? "1 peça selecionada" : `${count} peças selecionadas`;
}

document.querySelectorAll(".category-filter").forEach((button) => {
  button.addEventListener("click", () => filterProducts(button.dataset.category));
});
document.querySelectorAll("[data-category-link]").forEach((link) => {
  link.addEventListener("click", () => { filterProducts(link.dataset.categoryLink); closeMenu(); });
});

function openDialog(dialog, opener = document.activeElement) {
  const previousDialog = dialogs.find((item) => item.open);
  // Keep the original page control when moving from search to product preview.
  if (!previousDialog) returnFocus = opener;
  if (previousDialog) previousDialog.close("switch");
  closeMenu();
  dialog.showModal();
  document.body.classList.add("has-dialog");
}

dialogs.forEach((dialog) => {
  dialog.querySelectorAll(".close-dialog").forEach((button) => button.addEventListener("click", () => dialog.close()));
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (dialogs.some((item) => item.open)) return;
    document.body.classList.remove("has-dialog");
    if (returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  });
});

function showProduct(id) {
  const product = products.find((item) => item.id === id);
  if (!product) return;
  const image = document.querySelector("#detail-image");
  image.src = product.image;
  image.alt = product.alt;
  for (const [field, value] of Object.entries({
    title: product.name, category: product.label.toLocaleUpperCase("pt-BR"), price: product.price,
    description: product.description, color: product.color, material: product.material,
  })) document.querySelector(`#detail-${field}`).textContent = value;
  openDialog(productDialog);
}

document.querySelectorAll("[data-open-product]").forEach((button) => {
  button.addEventListener("click", () => showProduct(button.dataset.openProduct));
});

function normalize(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}

function renderSearch() {
  const terms = normalize(searchInput.value).split(/\s+/).filter(Boolean);
  const matches = products.filter((product) => terms.every((term) => normalize(`${product.name} ${product.keywords}`).includes(term)));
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
    return;
  }
  matches.forEach((product) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "search-result";
    button.setAttribute("aria-label", `Conhecer ${product.name}, ${product.price}`);
    const image = document.createElement("img");
    image.src = product.image;
    image.alt = "";
    image.width = 75;
    image.height = 94;
    const copy = document.createElement("span");
    const name = document.createElement("span");
    name.className = "search-result-name";
    name.textContent = product.name;
    const price = document.createElement("span");
    price.className = "search-result-price";
    price.textContent = product.price;
    copy.append(name, price);
    button.append(image, copy);
    button.addEventListener("click", () => showProduct(product.id));
    searchResults.append(button);
  });
}

document.querySelector(".search-toggle").addEventListener("click", () => {
  searchInput.value = "";
  renderSearch();
  openDialog(searchDialog);
  searchInput.focus();
});
searchInput.addEventListener("input", renderSearch);
