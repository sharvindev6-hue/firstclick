"use client";

import Link from "next/link";
import { COLOURS, findProduct } from "@/shop/catalog";
import { useShop } from "../shop-context";

export default function BagPage() {
  const { base, items, productName, ready, remove } = useShop();
  if (!ready) return <h1>Your bag</h1>;
  if (!items.length)
    return (
      <>
        <h1>Your bag</h1>
        <p>
          Your bag is empty. <Link href={base}>Keep shopping</Link>
        </p>
      </>
    );
  const subtotal = items.reduce((sum, i) => sum + findProduct(i.productId)!.price * i.quantity, 0);
  return (
    <div className="narrow">
      <h1>Your bag</h1>
      <ul className="lines">
        {items.map((item) => {
          const product = findProduct(item.productId)!;
          return (
            <li key={`${item.productId}-${item.colour}-${item.size}`}>
              <div>
                <strong>{productName(product)}</strong>
                <span className="muted">
                  {COLOURS[item.colour].label}, size {item.size}, quantity {item.quantity}
                </span>
              </div>
              <span>${product.price * item.quantity}</span>
              <button type="button" className="link" onClick={() => remove(item)}>Remove</button>
            </li>
          );
        })}
      </ul>
      <p className="total">
        <span>Subtotal, before delivery</span>
        <strong>${subtotal}</strong>
      </p>
      <Link className="button" href={`${base}/checkout`}>Check out</Link>
    </div>
  );
}
