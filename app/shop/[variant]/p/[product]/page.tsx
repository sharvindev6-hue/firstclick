import { notFound } from "next/navigation";
import { findProduct } from "@/shop/catalog";
import { ProductDetails } from "./product-details";

export default async function ProductPage({ params }: { params: Promise<{ product: string }> }) {
  const product = findProduct((await params).product);
  if (!product) notFound();
  return <ProductDetails product={product} />;
}
