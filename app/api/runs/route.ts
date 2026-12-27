import { z } from "zod";
import { modelDecider } from "@/agent/decide";
import { PERSONAS } from "@/agent/personas";
import { connect, providerFromEnv, providerSchema } from "@/agent/provider";
import { isBusy, startRun } from "@/run/live";
import { rejectOtherSites, rejectUnknownProvider } from "@/server/guard";

const body = z.object({
  variant: z.enum(["a", "b"]),
  walkers: z.int().min(1).max(PERSONAS.length),
  // Left out when the connection comes from .env.local.
  provider: providerSchema.optional(),
});

export async function POST(request: Request) {
  const rejected = rejectOtherSites(request);
  if (rejected) return rejected;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Check the AI connection details." }, { status: 400 });
  const denied = parsed.data.provider && rejectUnknownProvider(parsed.data.provider.baseUrl);
  if (denied) return denied;
  const provider = parsed.data.provider ?? providerFromEnv();
  if (!provider) return Response.json({ error: "Connect an AI provider first." }, { status: 400 });
  if (isBusy()) return Response.json({ error: "A run is already going. Stop it first." }, { status: 409 });
  const id = startRun({
    origin: process.env.FIRSTCLICK_ORIGIN ?? `http://localhost:${process.env.PORT ?? 3000}`,
    variant: parsed.data.variant,
    personas: PERSONAS.slice(0, parsed.data.walkers),
    decide: modelDecider(connect(provider)),
    brain: provider.model,
    scripted: false,
  });
  return Response.json({ id }, { status: 201 });
}
