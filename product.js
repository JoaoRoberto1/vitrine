import { products, catalogStore, formatPrice, getProduct } from "./products.js";
import { createProductCard } from "./storefront.js";
import { cart } from "./cart-store.js";

const params = new URLSearchParams(window.location.search);
const product = getProduct(params.get("id"));
const content = document.querySelector("#product-content");
const unavailable = document.querySelector("#product-unavailable");
const catalogSignature = () => JSON.stringify(catalogStore.getSnapshot().products.map(({ id, name, priceCents, description, active }) => ({ id, name, priceCents, description, active })));
let renderedCatalog = catalogSignature();
catalogStore.subscribe(() => {
  const updatedCatalog = catalogSignature();
  if (updatedCatalog === renderedCatalog) return;
  renderedCatalog = updatedCatalog;
  // The URL already preserves the current variant; rebuild its page without duplicating handlers.
  document.querySelector("#add-to-cart").disabled = true;
  window.location.reload();
});

if (!product) {
  unavailable.hidden = false;
  document.title = "Peça não encontrada — Vitrine";
} else {
  renderProduct(product);
}

function renderProduct(item) {
  let selectedColor = item.colors.find((color) => color.id === params.get("color")) || item.colors[0];
  let selectedSize = item.sizes.includes(params.get("size")) ? params.get("size") : "";
  const colorOptions = document.querySelector("#color-options");
  const sizeOptions = document.querySelector("#size-options");
  const image = document.querySelector("#piece-image");
  const zoomImage = document.querySelector("#photo-dialog-image");
  const cartFeedback = document.querySelector("#add-cart-feedback");
  const viewCartLink = document.querySelector("#view-cart-link");
  const sizeField = document.querySelector(".size-fieldset");

  function updateStorageNote(snapshot) {
    document.querySelector("#product-storage-note").hidden = snapshot.persistent;
  }
  updateStorageNote(cart.getSnapshot());
  cart.subscribe(updateStorageNote);

  document.querySelector("#add-to-cart").addEventListener("click", () => {
    cartFeedback.classList.remove("is-error");
    sizeField.classList.remove("has-error");
    if (!selectedSize) {
      cartFeedback.textContent = "Escolha um tamanho antes de adicionar esta peça.";
      cartFeedback.classList.add("is-error");
      sizeField.classList.add("has-error");
      sizeOptions.querySelector("button:not(:disabled)")?.focus();
      return;
    }
    const result = cart.addItem({ productId: item.id, colorId: selectedColor.id, size: selectedSize, quantity: 1 });
    if (!result.ok) {
      cartFeedback.textContent = result.message || "Não foi possível adicionar esta peça. Confira sua seleção.";
      cartFeedback.classList.add("is-error");
      viewCartLink.hidden = !cart.getSnapshot().itemCount;
      return;
    }
    cartFeedback.textContent = `Peça adicionada ao carrinho: ${selectedColor.label}, tamanho ${selectedSize}.`;
    viewCartLink.hidden = false;
  });

  document.title = `${item.name} — Vitrine`;
  document.querySelector('meta[name="description"]').content = item.description;
  document.querySelector("#breadcrumb-name").textContent = item.name;
  document.querySelector("#piece-title").textContent = item.name;
  document.querySelector("#piece-price").textContent = formatPrice(item.price);
  document.querySelector("#piece-description").textContent = item.description;
  document.querySelector("#piece-tag").textContent = item.tag;
  document.querySelector("#piece-material").textContent = item.material;
  const category = document.querySelector("#piece-category");
  category.textContent = item.label;
  category.href = `./catalogo.html?category=${encodeURIComponent(item.category)}`;
  fillList("#piece-details", item.details);
  fillList("#piece-care", item.care);

  for (const color of item.colors) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "color-option";
    button.dataset.color = color.id;
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-label", `Cor ${color.label}`);
    const swatch = document.createElement("span");
    swatch.className = "color-swatch";
    swatch.style.backgroundColor = color.hex;
    swatch.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.textContent = color.label;
    button.append(swatch, label);
    button.addEventListener("click", () => {
      selectedColor = color;
      updateSelection(true);
    });
    colorOptions.append(button);
  }

  for (const size of item.sizes) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "size-option";
    button.dataset.size = size;
    button.textContent = size;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      selectedSize = size;
      updateSelection(true);
    });
    sizeOptions.append(button);
  }

  function updateSelection(updateUrl = false) {
    cartFeedback.textContent = "";
    cartFeedback.classList.remove("is-error");
    sizeField.classList.remove("has-error");
    viewCartLink.hidden = true;
    const unavailableSizes = selectedColor.unavailableSizes || [];
    if (unavailableSizes.includes(selectedSize)) selectedSize = "";
    if (item.sizes.length === 1 && !unavailableSizes.includes(item.sizes[0])) selectedSize = item.sizes[0];

    for (const button of colorOptions.children) button.setAttribute("aria-pressed", String(button.dataset.color === selectedColor.id));
    for (const button of sizeOptions.children) {
      const disabled = unavailableSizes.includes(button.dataset.size);
      button.disabled = disabled;
      button.setAttribute("aria-pressed", String(button.dataset.size === selectedSize));
      button.setAttribute("aria-label", `Tamanho ${button.dataset.size}${disabled ? ", indisponível nesta cor" : ""}`);
    }
    image.src = selectedColor.image;
    image.alt = selectedColor.alt;
    zoomImage.src = selectedColor.image;
    zoomImage.alt = selectedColor.alt;
    document.querySelector("#open-photo").setAttribute("aria-label", `Ampliar imagem de ${item.name}, cor ${selectedColor.label}`);
    document.querySelector("#selected-color").textContent = selectedColor.label;
    document.querySelector("#selected-size").textContent = selectedSize || "Escolha o seu";
    document.querySelector("#gallery-caption").textContent = selectedColor.label;
    document.querySelector("#photo-dialog-caption").textContent = `${item.name} · ${selectedColor.label}`;
    document.querySelector("#size-availability").hidden = !unavailableSizes.length;
    document.querySelector("#selection-status").textContent = selectedSize
      ? `${selectedColor.label} · tamanho ${selectedSize}. Uma combinação para chamar de sua.`
      : `${selectedColor.label}. Escolha um tamanho para completar sua combinação.`;

    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set("color", selectedColor.id);
      if (selectedSize) url.searchParams.set("size", selectedSize);
      else url.searchParams.delete("size");
      window.history.replaceState(null, "", url);
    }
  }

  if (item.sizeGuide) {
    document.querySelector("#open-size-guide").hidden = false;
    document.querySelector("#size-guide-product").textContent = item.name;
    const head = document.createElement("tr");
    for (const label of item.sizeGuide.columns) {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = label;
      head.append(cell);
    }
    document.querySelector("#size-guide-table thead").append(head);
    for (const values of item.sizeGuide.rows) {
      const row = document.createElement("tr");
      values.forEach((value, index) => {
        const cell = document.createElement(index === 0 ? "th" : "td");
        if (index === 0) cell.scope = "row";
        cell.textContent = value;
        row.append(cell);
      });
      document.querySelector("#size-guide-table tbody").append(row);
    }
  }

  const otherProducts = products.filter((candidate) => candidate.id !== item.id);
  const complementary = otherProducts.filter((candidate) => candidate.category !== item.category);
  const sameCategory = otherProducts.filter((candidate) => candidate.category === item.category);
  const related = [...complementary, ...sameCategory].slice(0, 3);
  const relatedGrid = document.querySelector("#related-products");
  related.forEach((candidate) => relatedGrid.append(createProductCard(candidate)));

  connectDialog("#open-photo", "#photo-dialog");
  connectDialog("#open-size-guide", "#size-guide-dialog");
  // Keep a direct link consistent with the valid variant actually shown.
  updateSelection(true);
  content.hidden = false;
}

function fillList(selector, values) {
  const list = document.querySelector(selector);
  values.forEach((value) => {
    const item = document.createElement("li");
    item.textContent = value;
    list.append(item);
  });
}

function connectDialog(openerSelector, dialogSelector) {
  const opener = document.querySelector(openerSelector);
  const dialog = document.querySelector(dialogSelector);
  opener.addEventListener("click", () => {
    dialog.showModal();
    document.body.classList.add("has-dialog");
  });
  dialog.querySelector("[data-product-dialog-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (!document.querySelector("dialog[open]")) document.body.classList.remove("has-dialog");
    opener.focus({ preventScroll: true });
  });
}
