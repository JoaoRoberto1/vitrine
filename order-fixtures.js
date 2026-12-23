import { baseProducts } from "./product-data.js";
import { calculateTotals } from "./checkout.js";

/** Fictional orders contain only catalog information, never customer details. */
export function createExampleOrders(now = new Date()) {
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) throw new TypeError("A data dos exemplos é inválida.");
  const statuses = ["new", "new", "preparing", "preparing", "shipped", "delivered",
    "preparing", "shipped", "delivered", "cancelled", "delivered", "delivered"];
  return statuses.map((status, index) => {
    const selected = [baseProducts[index % baseProducts.length]];
    if (index % 3 === 0) selected.push(baseProducts[(index + 2) % baseProducts.length]);
    const items = selected.map((product, itemIndex) => {
      const color = product.colors[index % product.colors.length];
      const sizes = product.sizes.filter((size) => !color.unavailableSizes?.includes(size));
      const quantity = index % 4 === 0 && itemIndex === 0 ? 2 : 1;
      const unitPriceCents = Math.round(product.price * 100);
      return {
        productId: product.id, colorId: color.id, size: sizes[Math.floor(sizes.length / 2)], quantity,
        name: product.name, colorLabel: color.label, image: color.image || product.image,
        unitPriceCents, lineTotalCents: unitPriceCents * quantity,
      };
    });
    const createdAt = new Date(date.getTime() - index * 13 * 60 * 60 * 1000).toISOString();
    const deliveryMethod = index % 4 === 1 ? "express" : "standard";
    return {
      version: 1, id: `VTR-DEMO-${String(index + 1).padStart(3, "0")}`, createdAt, items,
      ...calculateTotals({
        itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
        subtotalCents: items.reduce((sum, item) => sum + item.lineTotalCents, 0),
      }, deliveryMethod),
      deliveryMethod, paymentMethod: index % 2 === 0 ? "pix" : "card",
      status, source: "example", updatedAt: createdAt,
    };
  });
}
