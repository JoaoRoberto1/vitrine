import { catalogStore, formatPrice, normalize } from "./products.js";
import { orderStore, ORDER_STATUSES, getAllowedNextStatuses } from "./order-store.js";
import { DELIVERY_OPTIONS, PAYMENT_METHODS } from "./checkout.js";

const views = {
  overview: { title: "Um olhar sobre a loja.", description: "Acompanhe a coleção e o movimento dos seus pedidos demonstrativos.", label: "Visão geral" },
  products: { title: "Sua coleção, em detalhe.", description: "Edite as peças existentes e escolha o que aparece na vitrine.", label: "Produtos" },
  orders: { title: "Cada pedido, um encontro.", description: "Acompanhe os exemplos e as novas simulações feitas na loja.", label: "Pedidos" },
};
const $ = (selector) => document.querySelector(selector);
const money = (cents) => formatPrice(cents / 100);
const dateShort = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });
const dateFull = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short" });
const statusLabel = (id) => ORDER_STATUSES.find((status) => status.id === id)?.label || id;
const productDialog = $("#product-editor");
const orderDialog = $("#order-detail");
const sidebar = $("#admin-sidebar");
const menuButton = $("#admin-menu-toggle");
const menuOverlay = $("#admin-menu-overlay");
const desktop = matchMedia("(min-width: 901px)");
const dialogOpeners = new Map();
let activeView = "overview";
let editingProductId = null;
let viewingOrderId = null;
let displayedOrderStatus = null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function announce(text, error = false) {
  const notice = $("#admin-feedback");
  notice.textContent = text;
  notice.hidden = !text;
  notice.classList.toggle("is-error", error);
}

function badge(status, label = statusLabel(status)) {
  const node = element("span", "status-badge", label);
  node.dataset.status = status;
  return node;
}

function button(text, attribute, id, label) {
  const node = element("button", "row-action", text);
  node.type = "button";
  node.setAttribute(attribute, id);
  if (label) node.setAttribute("aria-label", label);
  return node;
}

function td(child, className = "") {
  const node = element("td", className);
  node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return node;
}

function renderProductRows() {
  const { products } = catalogStore.getSnapshot();
  const query = normalize($("#product-search").value);
  const status = $("#product-status").value;
  const visible = products.filter((product) =>
    (status === "all" || (status === "active" ? product.active : !product.active)) &&
    normalize(`${product.name} ${product.id} ${product.label}`).includes(query));
  const rows = visible.map((product) => {
    const row = element("tr");
    const identity = element("div", "admin-product");
    const image = element("img", "table-product-image");
    Object.assign(image, { src: product.image, alt: "", width: 48, height: 64, loading: "lazy" });
    const copy = element("div", "table-product-copy");
    copy.append(element("strong", "", product.name), element("p", "", `${product.colors.length} ${product.colors.length === 1 ? "cor" : "cores"} · ${product.sizes.length} ${product.sizes.length === 1 ? "tamanho" : "tamanhos"}`));
    identity.append(image, copy);
    row.append(td(identity), td(product.label), td(formatPrice(product.price), "table-money"), td(badge(product.active ? "active" : "hidden", product.active ? "Visível" : "Oculto")), td(button("Editar", "data-edit-product", product.id, `Editar ${product.name}`)));
    return row;
  });
  $("#admin-products").replaceChildren(...rows);
  $("#admin-products").closest("table").hidden = !visible.length;
  $("#products-empty").hidden = Boolean(visible.length);
  $("#product-count").textContent = `${visible.length} de ${products.length} peças`;
}

function orderRow(order) {
  const row = element("tr");
  const identity = element("div", "table-order-copy");
  identity.append(element("strong", "", order.id), element("p", "", order.source === "example" ? "Exemplo da coleção" : "Checkout da loja"));
  const date = element("time", "", dateShort.format(new Date(order.createdAt)));
  date.dateTime = order.createdAt;
  date.title = dateFull.format(new Date(order.createdAt));
  row.append(td(identity), td(date), td(`${order.itemCount} ${order.itemCount === 1 ? "peça" : "peças"}`), td(money(order.totalCents), "table-money"), td(badge(order.status)), td(button("Ver pedido", "data-open-order", order.id, `Ver pedido ${order.id}`)));
  return row;
}

function renderOrderRows() {
  const { orders } = orderStore.getSnapshot();
  const query = normalize($("#order-search").value);
  const status = $("#order-status").value;
  const visible = orders.filter((order) => (status === "all" || order.status === status) && normalize(`${order.id} ${order.items.map((item) => item.name).join(" ")} ${statusLabel(order.status)}`).includes(query));
  $("#admin-orders").replaceChildren(...visible.map(orderRow));
  $("#admin-orders").closest("table").hidden = !visible.length;
  $("#orders-empty").hidden = Boolean(visible.length);
  $("#order-count").textContent = `${visible.length} de ${orders.length} pedidos`;
  $("#sidebar-order-count").textContent = orders.filter((order) => order.status === "new").length;
}

function dayKey(date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function renderOverview() {
  const { orders } = orderStore.getSnapshot();
  const { products } = catalogStore.getSnapshot();
  const days = Number($("#overview-period").value) === 30 ? 30 : 7;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1);
  const periodOrders = orders.filter((order) => new Date(order.createdAt) >= start && new Date(order.createdAt) <= now);
  const sales = periodOrders.filter((order) => order.status !== "cancelled");
  const revenue = sales.reduce((sum, order) => sum + order.totalCents, 0);
  $("#metric-revenue").textContent = money(revenue);
  $("#metric-orders").textContent = periodOrders.length;
  $("#metric-ticket").textContent = money(sales.length ? Math.round(revenue / sales.length) : 0);
  $("#metric-products").textContent = products.filter((product) => product.active).length;
  $("#chart-total").textContent = money(revenue);
  $("#chart-period-label").textContent = `Últimos ${days} dias · pedidos não cancelados`;
  const totals = new Map();
  for (const order of sales) {
    const key = dayKey(new Date(order.createdAt));
    totals.set(key, (totals.get(key) || 0) + order.totalCents);
  }
  const daily = Array.from({ length: days }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    return { date, value: totals.get(dayKey(date)) || 0 };
  });
  const max = Math.max(1, ...daily.map((day) => day.value));
  const chart = $("#revenue-chart");
  chart.classList.toggle("is-month", days === 30);
  chart.replaceChildren(...daily.map((day, index) => {
    const column = element("div", "chart-day");
    const bar = element("div", "chart-bar");
    bar.style.setProperty("--bar-height", `${day.value / max * 100}%`);
    bar.tabIndex = 0;
    const label = `${dateShort.format(day.date)}: ${money(day.value)}`;
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", label);
    const tooltip = element("span", "chart-tooltip", label);
    tooltip.setAttribute("aria-hidden", "true");
    bar.append(tooltip);
    const axis = element("span", "chart-label", days === 7 || index % 5 === 0 || index === days - 1 ? String(day.date.getDate()).padStart(2, "0") : "");
    column.append(bar, axis);
    return column;
  }));
  const recent = periodOrders.slice(0, 5);
  if (recent.length) $("#recent-orders").replaceChildren(...recent.map(orderRow));
  else {
    const row = element("tr");
    const empty = td("Nenhum pedido neste período.", "table-empty");
    empty.colSpan = 6;
    row.append(empty);
    $("#recent-orders").replaceChildren(row);
  }
}

function renderStorageNote() {
  $("#admin-storage-note").hidden = catalogStore.getSnapshot().persistent && orderStore.getSnapshot().persistent;
}

function renderAll() {
  renderProductRows();
  renderOrderRows();
  renderOverview();
  renderStorageNote();
  if (orderDialog.open && viewingOrderId) renderOrderDetail();
}

function setMenuOpen(open, returnFocus = false) {
  sidebar.classList.toggle("is-open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  menuOverlay.hidden = !open;
  document.body.classList.toggle("admin-menu-open", open);
  if (returnFocus) menuButton.focus();
}

function setView(name, { updateHistory = true, focus = true } = {}) {
  activeView = Object.hasOwn(views, name) ? name : "overview";
  for (const key of Object.keys(views)) $(`#${key}-view`).hidden = key !== activeView;
  const view = views[activeView];
  $("#admin-title").textContent = view.title;
  $("#admin-description").textContent = view.description;
  $("#admin-breadcrumb").textContent = view.label;
  document.title = `${view.label} · Estúdio Vitrine`;
  for (const link of sidebar.querySelectorAll("[data-admin-view]")) {
    const selected = link.dataset.adminView === activeView;
    link.classList.toggle("is-active", selected);
    if (selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  setMenuOpen(false);
  if (updateHistory) {
    const url = new URL(location.href);
    url.searchParams.set("view", activeView);
    url.searchParams.delete("order");
    if (url.href !== location.href) history.pushState(null, "", url);
  }
  if (focus) $("#admin-title").focus();
}

function openDialog(dialog, opener) {
  setMenuOpen(false);
  dialogOpeners.set(dialog, opener || document.activeElement);
  if (!dialog.open) dialog.showModal();
  document.body.classList.add("has-dialog");
}

function closeDialog(dialog) {
  if (dialog.open) dialog.close();
}

for (const dialog of [productDialog, orderDialog]) {
  dialog.querySelectorAll("[data-close-dialog]").forEach((control) => control.addEventListener("click", () => closeDialog(dialog)));
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeDialog(dialog);
  });
  dialog.addEventListener("close", () => {
    if (!document.querySelector("dialog[open]")) document.body.classList.remove("has-dialog");
    const opener = dialogOpeners.get(dialog);
    const fallback = dialog === productDialog
      ? document.querySelector(`[data-edit-product="${CSS.escape(editingProductId || "")}"]`)
      : document.querySelector(`#${activeView}-view [data-open-order="${CSS.escape(viewingOrderId || "")}"]`);
    const focusTarget = [opener, fallback, $("#admin-title")].find((node) => node?.isConnected && node.getClientRects().length);
    focusTarget?.focus({ preventScroll: true });
    if (dialog === orderDialog) {
      const url = new URL(location.href);
      url.searchParams.delete("order");
      history.replaceState(null, "", url);
      viewingOrderId = null;
      displayedOrderStatus = null;
    }
  });
}

function clearEditorErrors() {
  for (const name of ["name", "price", "description"]) {
    $(`#editor-${name}-error`).hidden = true;
    $(`#editor-${name}-error`).textContent = "";
    $(`#editor-${name}`).removeAttribute("aria-invalid");
  }
  $("#product-editor-error").hidden = true;
}

function editorError(name, message) {
  const error = $(`#editor-${name}-error`);
  error.hidden = false;
  error.textContent = message;
  $(`#editor-${name}`).setAttribute("aria-invalid", "true");
}

function openProduct(id, opener) {
  const product = catalogStore.getSnapshot().products.find((item) => item.id === id);
  if (!product) return;
  editingProductId = id;
  clearEditorErrors();
  $("#product-editor-title").textContent = "Editar peça";
  $("#editor-name").value = product.name;
  $("#editor-price").value = product.price.toFixed(2).replace(".", ",");
  $("#editor-description").value = product.description;
  $("#editor-active").checked = product.active;
  $("#editor-image").src = product.image;
  $("#editor-image").alt = product.alt;
  $("#editor-category").textContent = `${product.label} · ${product.colors.length} ${product.colors.length === 1 ? "cor" : "cores"}`;
  openDialog(productDialog, opener);
  $("#editor-name").focus();
}

$("#product-editor-form").addEventListener("submit", (event) => {
  event.preventDefault();
  clearEditorErrors();
  const priceText = $("#editor-price").value.trim();
  if (!/^\d+(?:[,.]\d{1,2})?$/.test(priceText)) {
    editorError("price", "Informe um preço como 249,90, sem o símbolo de moeda.");
    $("#editor-price").focus();
    return;
  }
  const result = catalogStore.updateProduct(editingProductId, {
    name: $("#editor-name").value,
    priceCents: Math.round(Number(priceText.replace(",", ".")) * 100),
    description: $("#editor-description").value,
    active: $("#editor-active").checked,
  });
  if (!result.ok) {
    const fields = { name: "name", priceCents: "price", description: "description" };
    let first = null;
    for (const [key, message] of Object.entries(result.errors || {})) {
      if (!fields[key]) continue;
      editorError(fields[key], message);
      first ||= $(`#editor-${fields[key]}`);
    }
    $("#product-editor-error").textContent = result.message || "Confira os campos destacados.";
    $("#product-editor-error").hidden = false;
    first?.focus();
    return;
  }
  closeDialog(productDialog);
  announce(catalogStore.getSnapshot().persistent
    ? "Peça atualizada. As alterações já aparecem na loja neste navegador."
    : "Peça atualizada apenas nesta página. Não foi possível salvar a alteração no navegador.");
});

function renderOrderDetail() {
  const order = orderStore.getSnapshot().orders.find((item) => item.id === viewingOrderId);
  if (!order) {
    closeDialog(orderDialog);
    announce("Este pedido não está mais disponível neste navegador.", true);
    return;
  }
  $("#order-detail-title").textContent = `Pedido ${order.id}`;
  $("#order-detail-date").textContent = dateFull.format(new Date(order.createdAt));
  $("#order-detail-source").textContent = order.source === "example" ? "Pedido de exemplo" : "Criado no checkout demonstrativo";
  $("#order-detail-status").replaceChildren(badge(order.status));
  $("#order-detail-items").replaceChildren(...order.items.map((item) => {
    const row = element("li", "detail-item");
    const image = element("img");
    Object.assign(image, { src: item.image, alt: "", width: 58, height: 80, loading: "lazy" });
    const copy = element("div");
    copy.append(element("strong", "", item.name), element("p", "", `${item.colorLabel} · ${item.size}`), element("p", "", `${item.quantity} ${item.quantity === 1 ? "peça" : "peças"} · ${money(item.unitPriceCents)} cada`));
    row.append(image, copy, element("span", "detail-item-total", money(item.lineTotalCents)));
    return row;
  }));
  $("#detail-subtotal").textContent = money(order.subtotalCents);
  $("#detail-shipping").textContent = order.shippingCents ? money(order.shippingCents) : "Grátis";
  $("#detail-total").textContent = money(order.totalCents);
  $("#detail-delivery").textContent = DELIVERY_OPTIONS.find((method) => method.id === order.deliveryMethod)?.label || "Entrega simulada";
  $("#detail-payment").textContent = `${PAYMENT_METHODS.find((method) => method.id === order.paymentMethod)?.label || "Pagamento"} · simulado`;
  const allowed = getAllowedNextStatuses(order.status);
  const select = $("#next-order-status");
  const previous = displayedOrderStatus === order.status ? select.value : "";
  const placeholder = element("option", "", allowed.length ? "Selecione o próximo status" : "Nenhuma alteração disponível");
  placeholder.value = "";
  select.replaceChildren(placeholder, ...allowed.map((status) => {
    const option = element("option", "", statusLabel(status));
    option.value = status;
    return option;
  }));
  select.value = allowed.includes(previous) ? previous : "";
  select.disabled = !allowed.length;
  $("#save-order-status").hidden = !allowed.length;
  $("#save-order-status").disabled = !select.value;
  $("#order-status-note").textContent = allowed.length ? "A alteração atualiza apenas este pedido demonstrativo." : `Este pedido está ${order.status === "cancelled" ? "cancelado" : "concluído"} e não possui próximos status.`;
  displayedOrderStatus = order.status;
}

function openOrder(id, opener, updateUrl = true) {
  if (!orderStore.getSnapshot().orders.some((order) => order.id === id)) {
    announce("Este pedido não foi encontrado neste navegador.", true);
    return;
  }
  viewingOrderId = id;
  displayedOrderStatus = null;
  $("#order-detail-feedback").hidden = true;
  renderOrderDetail();
  openDialog(orderDialog, opener);
  $("#order-detail-title").focus();
  if (updateUrl) {
    const url = new URL(location.href);
    url.searchParams.set("order", id);
    history.replaceState(null, "", url);
  }
}

$("#next-order-status").addEventListener("change", () => {
  $("#save-order-status").disabled = !$("#next-order-status").value;
});
$("#save-order-status").addEventListener("click", () => {
  const status = $("#next-order-status").value;
  const result = orderStore.updateStatus(viewingOrderId, status);
  const message = result.ok ? `Pedido atualizado: ${statusLabel(status)}.` : result.message || "Não foi possível atualizar o pedido.";
  $("#order-detail-feedback").textContent = message;
  $("#order-detail-feedback").hidden = false;
  $("#order-detail-feedback").classList.toggle("is-error", !result.ok);
  if (result.ok) announce(message);
});

document.addEventListener("click", (event) => {
  const navigation = event.target.closest("[data-admin-view]");
  if (navigation) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    closeDialog(productDialog);
    closeDialog(orderDialog);
    setView(navigation.dataset.adminView);
    return;
  }
  const edit = event.target.closest("[data-edit-product]");
  if (edit) openProduct(edit.dataset.editProduct, edit);
  const order = event.target.closest("[data-open-order]");
  if (order) openOrder(order.dataset.openOrder, order);
});

for (const selector of ["#product-search", "#product-status"]) $(selector).addEventListener(selector.endsWith("search") ? "input" : "change", renderProductRows);
for (const selector of ["#order-search", "#order-status"]) $(selector).addEventListener(selector.endsWith("search") ? "input" : "change", renderOrderRows);
$("#clear-product-filters").addEventListener("click", () => {
  $("#product-search").value = "";
  $("#product-status").value = "all";
  renderProductRows();
  $("#product-search").focus();
});
$("#clear-order-filters").addEventListener("click", () => {
  $("#order-search").value = "";
  $("#order-status").value = "all";
  renderOrderRows();
  $("#order-search").focus();
});
$("#overview-period").addEventListener("change", renderOverview);
menuButton.addEventListener("click", () => setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true"));
menuOverlay.addEventListener("click", () => setMenuOpen(false, true));
desktop.addEventListener("change", () => setMenuOpen(false));
document.addEventListener("keydown", (event) => {
  if (menuButton.getAttribute("aria-expanded") !== "true") return;
  if (event.key === "Escape") {
    event.preventDefault();
    setMenuOpen(false, true);
  }
  if (event.key === "Tab") {
    const controls = [menuButton, ...sidebar.querySelectorAll("a[href], button:not(:disabled)")];
    const position = controls.indexOf(document.activeElement);
    if (event.shiftKey && position <= 0) { event.preventDefault(); controls.at(-1).focus(); }
    else if (!event.shiftKey && (position === -1 || position === controls.length - 1)) { event.preventDefault(); controls[0].focus(); }
  }
});

function readRoute() {
  closeDialog(productDialog);
  const params = new URL(location.href).searchParams;
  setView(params.get("view"), { updateHistory: false, focus: false });
  const order = params.get("order");
  if (order) openOrder(order, $("#admin-title"), false);
  else closeDialog(orderDialog);
}

catalogStore.subscribe(renderAll);
orderStore.subscribe(renderAll);
window.addEventListener("popstate", readRoute);
window.addEventListener("pageshow", () => {
  catalogStore.refresh();
  orderStore.refresh();
  renderAll();
  readRoute();
});
renderAll();
readRoute();
