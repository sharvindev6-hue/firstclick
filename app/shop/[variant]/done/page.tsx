import Link from "next/link";
import { redirect } from "next/navigation";

export default async function DonePage({ params, searchParams }: {
  params: Promise<{ variant: string }>;
  searchParams: Promise<{ order?: string }>;
}) {
  const [{ variant }, { order }] = await Promise.all([params, searchParams]);
  if (!order || !/^FL-\d+$/.test(order)) redirect(`/shop/${variant}`);
  return (
    <div className="narrow">
      <h1>Order confirmed</h1>
      <p>
        Your order number is <strong>{order}</strong>. You’ll pay when it arrives.
      </p>
      <Link href={`/shop/${variant}`}>Back to the shop</Link>
    </div>
  );
}
