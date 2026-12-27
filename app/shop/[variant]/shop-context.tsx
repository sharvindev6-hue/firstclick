"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { CATEGORIES, type Category, type Product } from "@/shop/catalog";
import { hasFlaw, type FlawId, type Variant } from "@/shop/flaws";
import type { Order } from "@/shop/order";

type Item = Order["items"][number];

function useShopState(variant: Variant) {
  const key = `fell-lane-bag-${variant}`;
  const [items, setItems] = useState<Item[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setItems(JSON.parse(localStorage.getItem(key) ?? "[]"));
    } catch {
      localStorage.removeItem(key);
    }
    setReady(true);
  }, [key]);

  useEffect(() => {
    if (ready) localStorage.setItem(key, JSON.stringify(items));
  }, [items, key, ready]);

  return useMemo(() => {
    const flawed = (flaw: FlawId) => hasFlaw(variant, flaw);
    const same = (a: Item, b: Item) => a.productId === b.productId && a.colour === b.colour && a.size === b.size;
    return {
      variant,
      base: `/shop/${variant}`,
      ready,
      items,
      flawed,
      categoryName: (category: Category) =>
        category === "rain" && flawed("jargon-category") ? "Shells" : CATEGORIES[category],
      productName: (product: Product) =>
        flawed("jargon-category") ? product.name.replace("Rain Jacket", "Shell") : product.name,
      add: (item: Item) =>
        setItems((all) =>
          all.some((i) => same(i, item))
            ? all.map((i) => (same(i, item) ? { ...i, quantity: Math.min(10, i.quantity + 1) } : i))
            : [...all, item],
        ),
      remove: (item: Item) => setItems((all) => all.filter((i) => !same(i, item))),
      clear: () => setItems([]),
    };
  }, [variant, items, ready]);
}

const ShopContext = createContext<ReturnType<typeof useShopState> | null>(null);

export function ShopProvider({ variant, children }: { variant: Variant; children: ReactNode }) {
  return <ShopContext value={useShopState(variant)}>{children}</ShopContext>;
}

export function useShop() {
  const shop = useContext(ShopContext);
  if (!shop) throw new Error("useShop must be used inside ShopProvider");
  return shop;
}
