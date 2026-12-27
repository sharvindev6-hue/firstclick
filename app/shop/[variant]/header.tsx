"use client";

import Link from "next/link";
import { CATEGORIES, type Category } from "@/shop/catalog";
import { useShop } from "./shop-context";

export function Header() {
  const { base, items, categoryName } = useShop();
  const count = items.reduce((sum, i) => sum + i.quantity, 0);
  return (
    <header className="shop-header">
      <Link href={base} className="brand">Fell &amp; Lane</Link>
      <nav aria-label="Categories">
        {(Object.keys(CATEGORIES) as Category[]).map((c) => (
          <Link key={c} href={`${base}/c/${c}`}>{categoryName(c)}</Link>
        ))}
      </nav>
      <Link href={`${base}/bag`}>Bag ({count})</Link>
    </header>
  );
}
