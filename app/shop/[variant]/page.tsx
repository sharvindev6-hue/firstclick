"use client";

import Link from "next/link";
import { CATEGORIES, COLOURS, PRODUCTS, type Category } from "@/shop/catalog";
import { ProductArt } from "./product-art";
import { useShop } from "./shop-context";

export default function ShopHome() {
  const { base, categoryName } = useShop();
  return (
    <>
      <h1 className="display">Clothes and packs for wet hills</h1>
      <ul className="grid three">
        {(Object.keys(CATEGORIES) as Category[]).map((c) => {
          const product = PRODUCTS.find((p) => p.category === c)!;
          return (
            <li key={c}>
              <Link href={`${base}/c/${c}`}>
                <ProductArt shape={product.shape} hex={COLOURS[product.colours[0]!].hex} />
                <strong>{categoryName(c)}</strong>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
