import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { RUNS_DIR } from "@/run/simulate";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; shot: string }> }) {
  const { id, shot } = await params;
  if (!/^[\da-f-]{36}$/.test(id) || !/^[\da-f]{16}\.jpg$/.test(shot)) return new Response(null, { status: 404 });
  const image = await readFile(join(RUNS_DIR, id, shot)).catch(() => null);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable" } });
}
