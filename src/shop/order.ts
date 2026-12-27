import { z } from "zod";
import { COLOURS, DELIVERY, findProduct, PROTECTION_PRICE, type Colour, type Delivery } from "./catalog";

export const orderSchema = z.object({
  variant: z.enum(["a", "b"]),
  items: z
    .array(
      z.object({
        productId: z.string(),
        colour: z.enum(Object.keys(COLOURS) as [Colour, ...Colour[]]),
        size: z.string(),
        quantity: z.int().min(1).max(10),
      }),
    )
    .min(1)
    .max(20)
    .refine(
      (items) =>
        items.every((item) => {
          const product = findProduct(item.productId);
          return product?.colours.includes(item.colour) && product.sizes.includes(item.size);
        }),
      "Unknown product, colour or size",
    ),
  delivery: z.enum(Object.keys(DELIVERY) as [Delivery, ...Delivery[]]),
  protectionPlan: z.boolean(),
  contact: z.object({
    name: z.string().trim().min(1).max(100),
    email: z.email().max(200),
    phone: z.string().trim().min(5).max(30),
    address: z.string().trim().min(3).max(200),
    city: z.string().trim().min(1).max(100),
    postcode: z.string().trim().min(3).max(12),
  }),
});
export type Order = z.infer<typeof orderSchema>;

export function orderTotal(order: Pick<Order, "items" | "delivery" | "protectionPlan">) {
  const goods = order.items.reduce((sum, i) => sum + (findProduct(i.productId)?.price ?? 0) * i.quantity, 0);
  return goods + DELIVERY[order.delivery].price + (order.protectionPlan ? PROTECTION_PRICE : 0);
}
