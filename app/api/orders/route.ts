import { rejectOtherSites } from "@/server/guard";
import { cookies } from "next/headers";
import { orderSchema } from "@/shop/order";
import { openStore, RUN_COOKIE, type Store } from "@/shop/store";

let store: Store | undefined;

export async function POST(request: Request) {
  const denied = rejectOtherSites(request);
  if (denied) return denied;
  const parsed = orderSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid order" }, { status: 400 });
  const runId = (await cookies()).get(RUN_COOKIE)?.value ?? "visitor";
  store ??= openStore();
  const id = store.add(runId.slice(0, 100), parsed.data);
  return Response.json({ number: `FL-${String(id).padStart(5, "0")}` }, { status: 201 });
}
