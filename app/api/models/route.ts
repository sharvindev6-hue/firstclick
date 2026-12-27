import { listModels, providerSchema, ProviderError } from "@/agent/provider";
import { rejectOtherSites, rejectUnknownProvider } from "@/server/guard";

const body = providerSchema.pick({ format: true, baseUrl: true, apiKey: true });

export async function POST(request: Request) {
  const rejected = rejectOtherSites(request);
  if (rejected) return rejected;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter a full address, like https://api.example.com/v1." }, { status: 400 });
  const denied = rejectUnknownProvider(parsed.data.baseUrl);
  if (denied) return denied;
  try {
    return Response.json({ models: await listModels(parsed.data) });
  } catch (error) {
    if (error instanceof ProviderError) return Response.json({ error: error.message }, { status: 502 });
    throw error;
  }
}
