import { cart } from "./cart-store.js";
import { orderStore } from "./order-store.js";
import { formatPrice } from "./products.js";
import { DELIVERY_OPTIONS, PAYMENT_METHODS, calculateTotals, validateCheckout, createOrderReceipt, sanitizeReceipt, receiptStore } from "./checkout.js";

const form = document.querySelector("#checkout-form");
const layout = document.querySelector("#checkout-layout");
const empty = document.querySelector("#checkout-empty");
const confirmation = document.querySelector("#order-confirmation");
const missing = document.querySelector("#receipt-missing");
const feedback = document.querySelector("#checkout-feedback");
const errorSummary = document.querySelector("#checkout-error-summary");
const submitButton = document.querySelector("#confirm-order");
const addressFields = ["fullName", "email", "postalCode", "street", "number", "complement", "district", "city", "state"];
let reviewedSnapshot = cart.getSnapshot();
let submitting = false;
let receiptVisible = false;
let validationStarted = false;

const selectionKey = (snapshot) => JSON.stringify(snapshot.items.map(({ productId, colorId, size, quantity, unitPriceCents }) => ({ productId, colorId, size, quantity, unitPriceCents })));
const money = (cents) => formatPrice(cents / 100);
const field = (name) => form.elements.namedItem(name);
const selectedDelivery = () => field("deliveryMethod").value || "standard";

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderItems(target, items) {
  const nodes = items.map((item) => {
    const row = element("li", "checkout-item");
    const image = element("img", "checkout-item-image");
    image.src = item.image || item.color.image;
    image.alt = "";
    image.width = 1024;
    image.height = 1536;
    image.loading = "lazy";
    const copy = element("div", "checkout-item-copy");
    copy.append(
      element("h3", "", item.name || item.product.name),
      element("p", "checkout-item-variant", `${item.colorLabel || item.color.label} · Tamanho ${item.size}`),
      element("p", "checkout-item-quantity", `${item.quantity} ${item.quantity === 1 ? "peça" : "peças"} · ${money(item.unitPriceCents)} cada`),
    );
    row.append(image, copy, element("p", "checkout-item-total", money(item.lineTotalCents)));
    return row;
  });
  target.replaceChildren(...nodes);
}

function announce(message, error = false) {
  feedback.textContent = message;
  feedback.hidden = !message;
  feedback.classList.toggle("is-error", error);
}

function clearFieldError(name) {
  const error = document.getElementById(`${name}-error`);
  if (error) {
    error.textContent = "";
    error.hidden = true;
  }
  const input = field(name);
  if (input instanceof HTMLElement) input.removeAttribute("aria-invalid");
  if (!form.querySelector('[aria-invalid="true"]')) errorSummary.hidden = true;
}

function showErrors(errors) {
  for (const name of addressFields) clearFieldError(name);
  for (const [name, message] of Object.entries(errors)) {
    const error = document.getElementById(`${name}-error`);
    if (error) {
      error.hidden = false;
      error.textContent = message;
    }
    const input = field(name);
    if (input instanceof HTMLElement) input.setAttribute("aria-invalid", "true");
  }
  errorSummary.hidden = !Object.keys(errors).length;
  errorSummary.textContent = "Confira os campos destacados para continuar.";
  if (errors.deliveryMethod || errors.paymentMethod) errorSummary.textContent = errors.deliveryMethod || errors.paymentMethod;
}

function getValues() {
  return Object.fromEntries(new FormData(form));
}

function updateTotals() {
  const totals = calculateTotals(reviewedSnapshot, selectedDelivery());
  document.querySelector("#checkout-item-count").textContent = `${totals.itemCount} ${totals.itemCount === 1 ? "peça" : "peças"}`;
  document.querySelector("#checkout-subtotal").textContent = money(totals.subtotalCents);
  document.querySelector("#checkout-shipping").textContent = totals.shippingCents ? money(totals.shippingCents) : "Grátis";
  document.querySelector("#checkout-total").textContent = money(totals.totalCents);
  const standard = calculateTotals(reviewedSnapshot, "standard");
  document.querySelector("#standard-price").textContent = standard.shippingCents ? money(standard.shippingCents) : "Grátis";
  document.querySelector("#express-price").textContent = money(calculateTotals(reviewedSnapshot, "express").shippingCents);
}

function renderCart(snapshot) {
  if (submitting || receiptVisible) return;
  const changed = selectionKey(snapshot) !== selectionKey(reviewedSnapshot);
  const focusWasInForm = layout.contains(document.activeElement);
  reviewedSnapshot = snapshot;
  layout.hidden = !snapshot.itemCount;
  empty.hidden = Boolean(snapshot.itemCount);
  submitButton.disabled = !snapshot.itemCount;
  document.querySelector("#checkout-storage-note").hidden = snapshot.persistent;
  renderItems(document.querySelector("#checkout-items"), snapshot.items);
  updateTotals();
  if (changed) announce(snapshot.itemCount ? "Seu carrinho foi atualizado. Confira as peças e o total antes de confirmar." : "Seu carrinho está vazio. Escolha uma peça para continuar.");
  if (!snapshot.itemCount && focusWasInForm) document.querySelector("#checkout-empty-title").focus();
}

function renderReceipt(receipt, { persistent = true, cartPersistent = true, focus = false } = {}) {
  receiptVisible = true;
  layout.hidden = true;
  empty.hidden = true;
  missing.hidden = true;
  document.querySelector("#checkout-intro").hidden = true;
  document.querySelector("#checkout-storage-note").hidden = true;
  feedback.hidden = true;
  errorSummary.hidden = true;
  confirmation.hidden = false;
  document.title = `${receipt.id} · Pedido demonstrativo — Vitrine`;
  document.querySelector("#order-number").textContent = receipt.id;
  document.querySelector("#order-date").textContent = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short" }).format(new Date(receipt.createdAt));
  renderItems(document.querySelector("#order-items"), receipt.items);
  document.querySelector("#order-subtotal").textContent = money(receipt.subtotalCents);
  document.querySelector("#order-shipping").textContent = receipt.shippingCents ? money(receipt.shippingCents) : "Grátis";
  document.querySelector("#order-total").textContent = money(receipt.totalCents);
  const delivery = DELIVERY_OPTIONS.find((option) => option.id === receipt.deliveryMethod);
  const payment = PAYMENT_METHODS.find((option) => option.id === receipt.paymentMethod);
  document.querySelector("#order-delivery").textContent = `${delivery.label} · ${delivery.estimate}`;
  document.querySelector("#order-payment").textContent = `${payment.label} · simulado`;
  document.querySelector("#receipt-storage-note").hidden = persistent;
  document.querySelector("#order-cart-note").hidden = cartPersistent;
  const orders = orderStore.getSnapshot();
  const savedInPanel = orders.persistent && orders.orders.some((order) => order.id === receipt.id);
  document.querySelector("#order-admin-note").hidden = savedInPanel;
  const adminLink = document.querySelector("#view-order-admin");
  adminLink.hidden = !savedInPanel;
  adminLink.href = `./admin.html?view=orders&order=${encodeURIComponent(receipt.id)}`;
  if (focus) document.querySelector("#confirmation-title").focus();
}

function showRoute() {
  const id = new URL(window.location.href).searchParams.get("pedido");
  if (id) {
    const receipt = receiptStore.get();
    if (receipt?.id === id) renderReceipt(receipt, { persistent: receiptStore.persistent, cartPersistent: cart.getSnapshot().persistent });
    else {
      receiptVisible = true;
      layout.hidden = true;
      empty.hidden = true;
      confirmation.hidden = true;
      document.querySelector("#checkout-intro").hidden = true;
      document.querySelector("#checkout-storage-note").hidden = true;
      feedback.hidden = true;
      errorSummary.hidden = true;
      missing.hidden = false;
    }
    return;
  }
  receiptVisible = false;
  confirmation.hidden = true;
  missing.hidden = true;
  document.querySelector("#checkout-intro").hidden = false;
  document.title = "Um último toque — Vitrine";
  renderCart(cart.refresh());
}

form.addEventListener("input", (event) => {
  const name = event.target.name;
  if (name === "postalCode") {
    const digits = event.target.value.replace(/\D/g, "").slice(0, 8);
    event.target.value = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
  }
  clearFieldError(name);
});

form.addEventListener("focusout", (event) => {
  if (!validationStarted || !addressFields.includes(event.target.name)) return;
  const { errors } = validateCheckout(getValues());
  const name = event.target.name;
  if (!errors[name]) return;
  const error = document.getElementById(`${name}-error`);
  error.textContent = errors[name];
  error.hidden = false;
  event.target.setAttribute("aria-invalid", "true");
});

form.addEventListener("change", (event) => {
  if (event.target.name === "deliveryMethod") updateTotals();
  clearFieldError(event.target.name);
});

document.querySelector("#fill-demo").addEventListener("click", () => {
  const example = {
    fullName: "Marina Costa", email: "marina@example.com", postalCode: "60000-000",
    street: "Rua da Coleção", number: "120", complement: "Apto 12", district: "Jardim Essencial", city: "Fortaleza", state: "CE",
  };
  for (const [name, value] of Object.entries(example)) field(name).value = value;
  showErrors({});
  announce("Dados fictícios preenchidos. Você pode ajustar as opções abaixo.");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (submitting || receiptVisible) return;
  validationStarted = true;
  announce("");
  const result = validateCheckout(getValues());
  showErrors(result.errors);
  if (!result.ok) {
    const first = field(Object.keys(result.errors)[0]);
    if (first instanceof HTMLElement) first.focus();
    else errorSummary.focus();
    return;
  }
  submitting = true;
  submitButton.disabled = true;
  try {
    const latest = cart.refresh();
    if (selectionKey(latest) !== selectionKey(reviewedSnapshot) || !latest.itemCount) {
      submitting = false;
      renderCart(latest);
      announce("Seu carrinho mudou. Confira o resumo atualizado antes de confirmar.", true);
      return;
    }
    const receipt = sanitizeReceipt(createOrderReceipt(latest, result.values));
    const completed = cart.completeCheckout(latest.items);
    if (!completed.ok) {
      submitting = false;
      renderCart(cart.getSnapshot());
      announce(completed.message, true);
      return;
    }
    const saved = receiptStore.save(receipt);
    orderStore.addOrder(receipt);
    form.reset();
    showErrors({});
    const url = new URL(window.location.href);
    url.searchParams.set("pedido", receipt.id);
    url.hash = "";
    window.history.replaceState(null, "", url);
    renderReceipt(receipt, { persistent: saved.persistent, cartPersistent: completed.persistent, focus: true });
  } catch {
    announce("Não foi possível concluir a demonstração. Confira sua seleção e tente novamente.", true);
  } finally {
    submitting = false;
    submitButton.disabled = receiptVisible || !cart.getSnapshot().itemCount;
  }
});

cart.subscribe(renderCart);
window.addEventListener("pageshow", showRoute);
window.addEventListener("popstate", showRoute);
showRoute();
