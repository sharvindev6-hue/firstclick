import type { Order } from "./shop/order";

const PERSON = {
  name: "Robin Hale",
  email: "robin.hale@example.com",
  phone: "555 014 2788",
  address: "14 Mill Lane",
  city: "Leeds",
  postcode: "LS1 4AP",
};

export const TASK = {
  id: "buy-green-rain-jacket",
  goal: "Buy one green Drizzle rain jacket in size medium, with standard delivery and no paid extras. You're finished when the shop confirms the order.",
  person: PERSON,
};

const squash = (value: string) => value.toLowerCase().replace(/\s+/g, "");

/** Returns every way the placed orders differ from the task. An empty list means success. */
export function checkOrders(orders: Order[]): string[] {
  const [order, ...extra] = orders;
  if (!order) return ["No order was placed"];
  const problems: string[] = [];
  if (extra.length) problems.push(`${orders.length} orders were placed instead of 1`);
  const [item, ...others] = order.items;
  if (others.length) problems.push("Extra items in the order");
  if (item?.productId !== "drizzle") problems.push(`Wrong product: ${item?.productId}`);
  if (item?.colour !== "moss") problems.push(`Wrong colour: ${item?.colour}`);
  if (item?.size !== "M") problems.push(`Wrong size: ${item?.size}`);
  if (item?.quantity !== 1) problems.push(`Wrong quantity: ${item?.quantity}`);
  if (order.delivery !== "standard") problems.push(`Wrong delivery: ${order.delivery}`);
  if (order.protectionPlan) problems.push("Paid for a protection plan by accident");
  for (const key of Object.keys(PERSON) as (keyof typeof PERSON)[]) {
    if (squash(order.contact[key]) !== squash(PERSON[key])) problems.push(`Wrong ${key}: ${order.contact[key]}`);
  }
  return problems;
}
