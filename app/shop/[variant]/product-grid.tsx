"use client";

import Link from "next/link";
import { COLOURS, PRODUCTS, type Category } from "@/shop/catalog";
import { ProductArt } from "./product-art";
import { useShop } from "./shop-context";

export function ProductGrid({ category }: { category: Category }) {
  const { base, categoryName, productName } = useShop();
  return (
    <>
      <h1>{categoryName(category)}</h1>
      <ul className="grid">
        {PRODUCTS.filter((p) => p.category === category).map((p) => (
          <li key={p.id}>
            <Link href={`${base}/p/${p.id}`}>
              <ProductArt shape={p.shape} hex={COLOURS[p.colours[0]!].hex} />
              <strong>{productName(p)}</strong>
              <span>${p.price}</span>
              <span className="muted">{p.colours.map((c) => COLOURS[c].label).join(", ")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
