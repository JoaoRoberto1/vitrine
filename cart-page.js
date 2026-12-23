import { cart, MAX_ITEM_QUANTITY } from "./cart-store.js";
import { formatPrice } from "./products.js";

const list = document.querySelector("#cart-items");
const layout = document.querySelector("#cart-layout");
const empty = document.querySelector("#cart-empty");
const feedback = document.querySelector("#cart-feedback");
const message = document.querySelector("#cart-message");
const undoButton = document.querySelector("#cart-undo");
const rows = new Map();
let lastRemoved = null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function productUrl(item) {
  const query = new URLSearchParams({ id: item.productId, color: item.colorId, size: item.size });
  return `./produto.html?${query}`;
}

function createRow(item) {
  const node = element("li", "cart-item");
  node.dataset.cartKey = item.key;
  const photo = element("a", "cart-item-photo");
  photo.href = productUrl(item);
  photo.tabIndex = -1;
  photo.setAttribute("aria-hidden", "true");
  const image = element("img");
  image.src = item.color.image;
  image.alt = "";
  image.width = 1024;
  image.height = 1536;
  image.loading = "lazy";
  photo.append(image);

  const copy = element("div", "cart-item-copy");
  const heading = element("h3");
  const title = element("a", "cart-item-title", item.product.name);
  title.href = productUrl(item);
  title.dataset.cartAction = "product";
  heading.append(title);
  const variant = element("p", "cart-item-variant", `${item.color.label} · Tamanho ${item.size}`);
  const unitPrice = element("p", "cart-item-unit");
  copy.append(element("p", "cart-item-category", item.product.label), heading, variant, unitPrice);

  const actions = element("div", "cart-item-actions");
  const quantity = element("div", "cart-quantity");
  quantity.setAttribute("role", "group");
  quantity.setAttribute("aria-label", `Quantidade de ${item.product.name}, ${item.color.label}, tamanho ${item.size}`);
  const decrease = element("button", "", "−");
  decrease.type = "button";
  decrease.dataset.cartAction = "decrease";
  decrease.setAttribute("aria-label", `Diminuir quantidade de ${item.product.name}, ${item.color.label}, tamanho ${item.size}`);
  const amount = element("span", "cart-quantity-value");
  const increase = element("button", "", "+");
  increase.type = "button";
  increase.dataset.cartAction = "increase";
  increase.setAttribute("aria-label", `Aumentar quantidade de ${item.product.name}, ${item.color.label}, tamanho ${item.size}`);
  quantity.append(decrease, amount, increase);
  const remove = element("button", "cart-remove", "Remover");
  remove.type = "button";
  remove.dataset.cartAction = "remove";
  remove.setAttribute("aria-label", `Remover ${item.product.name}, ${item.color.label}, tamanho ${item.size}`);
  actions.append(quantity, remove);
  copy.append(actions);

  const total = element("p", "cart-item-total");
  const subtotal = element("span");
  total.append(element("span", "cart-item-total-label", "Subtotal"), subtotal);
  node.append(photo, copy, total);
  return { node, unitPrice, amount, decrease, increase, subtotal, title, remove };
}

function focusedControl() {
  const active = document.activeElement;
  const row = active?.closest(".cart-item");
  if (!row || !list.contains(row)) return null;
  return { key: row.dataset.cartKey, action: active.dataset.cartAction, index: [...list.children].indexOf(row), active };
}

function preserveFocus(previous) {
  if (!previous) return;
  if (previous.active.isConnected && !previous.active.disabled && document.activeElement === previous.active) return;
  const row = rows.get(previous.key);
  if (row) {
    const target = row.node.querySelector(`[data-cart-action="${previous.action}"]`);
    const fallback = previous.action === "increase" ? row.decrease : row.increase;
    (target && !target.disabled ? target : !fallback.disabled ? fallback : row.title).focus({ preventScroll: true });
    return;
  }
  const adjacent = list.children[Math.min(previous.index, list.children.length - 1)];
  const target = adjacent?.querySelector('[data-cart-action="remove"]')
    || (!undoButton.hidden ? undoButton : document.querySelector("#cart-empty-link"));
  target.focus({ preventScroll: true });
}

function render(snapshot) {
  const previous = focusedControl();
  const keys = new Set(snapshot.items.map((item) => item.key));
  for (const [key, row] of rows) {
    if (!keys.has(key)) {
      row.node.remove();
      rows.delete(key);
    }
  }
  snapshot.items.forEach((item, index) => {
    let row = rows.get(item.key);
    if (!row) {
      row = createRow(item);
      rows.set(item.key, row);
    }
    row.unitPrice.textContent = `${formatPrice(item.unitPriceCents / 100)} por peça`;
    row.amount.textContent = item.quantity;
    row.amount.setAttribute("aria-label", `${item.quantity} ${item.quantity === 1 ? "peça" : "peças"}`);
    row.decrease.disabled = item.quantity <= 1;
    row.increase.disabled = item.quantity >= MAX_ITEM_QUANTITY;
    row.subtotal.textContent = formatPrice(item.lineTotalCents / 100);
    if (list.children[index] !== row.node) list.insertBefore(row.node, list.children[index] || null);
  });
  layout.hidden = !snapshot.items.length;
  empty.hidden = Boolean(snapshot.items.length);
  document.querySelector("#cart-item-count").textContent = `(${snapshot.itemCount})`;
  document.querySelector("#cart-summary-count").textContent = `${snapshot.itemCount} ${snapshot.itemCount === 1 ? "peça" : "peças"}`;
  document.querySelector("#cart-total").textContent = formatPrice(snapshot.subtotalCents / 100);
  document.querySelector("#cart-storage-warning").hidden = snapshot.persistent;
  document.querySelector("#cart-saved-note").hidden = !snapshot.persistent;
  preserveFocus(previous);
}

function announce(text, error = false) {
  feedback.hidden = false;
  feedback.classList.toggle("is-error", error);
  message.textContent = text;
  undoButton.hidden = !lastRemoved;
  if (lastRemoved) undoButton.setAttribute("aria-label", `Desfazer remoção de ${lastRemoved.name}, tamanho ${lastRemoved.size}`);
}

list.addEventListener("click", (event) => {
  const control = event.target.closest("button[data-cart-action]");
  if (!control || control.disabled) return;
  const key = control.closest(".cart-item").dataset.cartKey;
  const item = cart.getSnapshot().items.find((entry) => entry.key === key);
  if (!item) return;

  if (control.dataset.cartAction === "remove") {
    const priorRemoved = lastRemoved;
    lastRemoved = { productId: item.productId, colorId: item.colorId, size: item.size, quantity: item.quantity, name: item.product.name };
    // The undo control is available before subscribers move focus from a removed row.
    announce(`${item.product.name} saiu do seu carrinho.`);
    const result = cart.removeItem(key);
    if (!result.ok) {
      lastRemoved = priorRemoved;
      announce(result.message || "Não foi possível remover esta peça. Tente novamente.", true);
    }
    return;
  }

  const quantity = item.quantity + (control.dataset.cartAction === "increase" ? 1 : -1);
  const result = cart.setQuantity(key, quantity);
  if (!result.ok) announce(result.message || "Não foi possível alterar a quantidade. Tente novamente.", true);
  else announce(`${item.product.name}: ${quantity} ${quantity === 1 ? "peça" : "peças"}. Total dos produtos: ${formatPrice(cart.getSnapshot().subtotalCents / 100)}.`);
});

undoButton.addEventListener("click", () => {
  if (!lastRemoved) return;
  const removed = lastRemoved;
  const result = cart.addItem({ productId: removed.productId, colorId: removed.colorId, size: removed.size, quantity: removed.quantity });
  if (!result.ok) {
    announce(result.message || "Não foi possível restaurar esta peça. Você pode tentar novamente.", true);
    return;
  }
  lastRemoved = null;
  announce(`${removed.name} voltou para o seu carrinho.`);
  const restored = cart.getSnapshot().items.find((item) => item.productId === removed.productId && item.colorId === removed.colorId && item.size === removed.size);
  rows.get(restored?.key)?.title.focus({ preventScroll: true });
});

cart.subscribe(render);
render(cart.getSnapshot());
window.addEventListener("pageshow", () => cart.refresh());
