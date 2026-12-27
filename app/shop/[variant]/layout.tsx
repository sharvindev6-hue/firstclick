import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isVariant } from "@/shop/flaws";
import { Header } from "./header";
import { ShopProvider } from "./shop-context";

export const metadata: Metadata = { title: "Fell & Lane", description: "Outdoor clothing and packs" };

export default async function ShopLayout({ children, params }: { children: ReactNode; params: Promise<{ variant: string }> }) {
  const { variant } = await params;
  if (!isVariant(variant)) notFound();
  return (
    <ShopProvider variant={variant}>
      <Header />
      <main className="shop">{children}</main>
      <footer>Fell &amp; Lane is a pretend shop. Nothing is charged or sent.</footer>
    </ShopProvider>
  );
}
