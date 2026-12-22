import { formatPrice } from "./products.js";

export function createProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";
  card.dataset.product = product.id;
  card.dataset.category = product.category;
  const link = document.createElement("a");
  link.className = "product-photo";
  link.href = `./produto.html?id=${encodeURIComponent(product.id)}`;
  link.setAttribute("aria-label", `Conhecer ${product.name}`);
  const tag = document.createElement("span");
  tag.className = "product-tag";
  tag.textContent = product.tag;
  const photo = document.createElement("img");
  Object.assign(photo, { src: product.image, alt: product.alt, width: 1024, height: 1536, loading: "lazy" });
  const action = document.createElement("span");
  action.className = "photo-action";
  action.textContent = "Conhecer a peça";
  link.append(tag, photo, action);
  const info = document.createElement("div");
  info.className = "product-info";
  const copy = document.createElement("div");
  const category = document.createElement("p");
  category.className = "product-category";
  category.textContent = product.label.toLocaleUpperCase("pt-BR");
  const title = document.createElement("h3");
  const titleLink = document.createElement("a");
  titleLink.href = link.href;
  titleLink.textContent = product.name;
  title.append(titleLink);
  const colors = document.createElement("p");
  colors.className = "product-color";
  for (const color of product.colors) {
    const dot = document.createElement("span");
    dot.className = "color-dot";
    dot.style.backgroundColor = color.hex;
    dot.setAttribute("aria-hidden", "true");
    colors.append(dot);
  }
  const colorText = document.createElement("span");
  colorText.textContent = product.colors.length > 1 ? `${product.colors.length} cores` : product.colors[0].label;
  colors.append(colorText);
  if (product.colors.length > 1) colors.setAttribute("aria-label", `Cores: ${product.colors.map((color) => color.label).join(", ")}`);
  const price = document.createElement("span");
  price.className = "product-price";
  price.textContent = formatPrice(product.price);
  copy.append(category, title, colors);
  info.append(copy, price);
  card.append(link, info);
  return card;
}
