import { notFound } from "next/navigation";
import { isCategory } from "@/shop/catalog";
import { ProductGrid } from "../../product-grid";

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  if (!isCategory(category)) notFound();
  return <ProductGrid category={category} />;
}
