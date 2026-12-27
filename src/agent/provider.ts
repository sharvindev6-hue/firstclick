import { z } from "zod";

export const providerSchema = z.object({
  format: z.enum(["openai", "anthropic"]),
  baseUrl: z.url({ protocol: /^https?$/ }).transform((u) => u.replace(/\/+$/, "")),
  model: z.string().trim().min(1).max(200),
  apiKey: z.string().trim().max(1000).default(""),
  perMinute: z.coerce.number().int().min(1).max(1000).default(35),
});
export type Provider = z.infer<typeof providerSchema>;

export interface Preset {
  name: string;
  format: Provider["format"];
  baseUrl: string;
  needsKey: boolean;
}

export const PRESETS: Preset[] = [
  { name: "OpenAI", format: "openai", baseUrl: "https://api.openai.com/v1", needsKey: true },
  { name: "Anthropic", format: "anthropic", baseUrl: "https://api.anthropic.com/v1", needsKey: true },
  { name: "Google Gemini", format: "openai", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", needsKey: true },
  { name: "NVIDIA", format: "openai", baseUrl: "https://integrate.api.nvidia.com/v1", needsKey: true },
  { name: "OpenRouter", format: "openai", baseUrl: "https://openrouter.ai/api/v1", needsKey: true },
  { name: "Groq", format: "openai", baseUrl: "https://api.groq.com/openai/v1", needsKey: true },
  { name: "Ollama on this computer", format: "openai", baseUrl: "http://localhost:11434/v1", needsKey: false },
];

export type Complete = (prompt: { system: string; user: string }, signal: AbortSignal) => Promise<string>;

export class ProviderError extends Error {}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal.addEventListener("abort", stop, { once: true });
  });

function headers({ format, apiKey }: Pick<Provider, "format" | "apiKey">): Record<string, string> {
  if (format === "anthropic") return { "x-api-key": apiKey, "anthropic-version": "2023-06-01" };
  return apiKey ? { authorization: `Bearer ${apiKey}` } : {};
}

async function readError(response: Response, apiKey: string) {
  const body = (await response.text().catch(() => "")).slice(0, 300);
  const text = apiKey ? body.replaceAll(apiKey, "[key]") : body;
  if (response.status === 401 || response.status === 403) return "The AI provider rejected the API key.";
  if (response.status === 404) return "The AI provider doesn’t have that model or address.";
  if (response.status === 429) return "The AI provider’s request limit was reached.";
  return `The AI provider returned an error (${response.status}). ${text}`.trim();
}

const openaiReply = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string().nullish() }) })).min(1) });
const anthropicReply = z.object({ content: z.array(z.object({ type: z.string(), text: z.string().optional() })) });

export function connect(provider: Provider, { retryMs = 2000 } = {}): Complete {
  const { format, baseUrl, model, apiKey, perMinute } = provider;
  const gap = 60_000 / perMinute;
  let nextSlot = 0;

  return async ({ system, user }, signal) => {
    for (let attempt = 0; ; attempt++) {
      const now = Date.now();
      const slot = Math.max(now, nextSlot);
      nextSlot = slot + gap;
      if (slot > now) await sleep(slot - now, signal);

      const body =
        format === "anthropic"
          ? { model, system, max_tokens: 2000, messages: [{ role: "user", content: user }] }
          : { model, messages: [{ role: "system", content: system }, { role: "user", content: user }] };
      let response: Response | undefined;
      try {
        response = await fetch(`${baseUrl}/${format === "anthropic" ? "messages" : "chat/completions"}`, {
          method: "POST", redirect: "error",
          headers: { "content-type": "application/json", ...headers(provider) },
          body: JSON.stringify(body),
          signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]),
        });
      } catch (error) {
        signal.throwIfAborted();
        if (attempt >= 3) throw new ProviderError("Couldn’t reach the AI provider.", { cause: error });
      }
      if (response?.ok) {
        const json: unknown = await response.json().catch(() => null);
        if (format === "anthropic") {
          const parsed = anthropicReply.safeParse(json);
          if (parsed.success) return parsed.data.content.map((c) => c.text ?? "").join("");
        } else {
          const parsed = openaiReply.safeParse(json);
          if (parsed.success) return parsed.data.choices[0]!.message.content ?? "";
        }
        throw new ProviderError("The AI provider sent a reply in an unexpected format.");
      }
      if (response) {
        const retryable = response.status === 429 || response.status >= 500;
        if (!retryable || attempt >= 3) throw new ProviderError(await readError(response, apiKey));
      }
      const wait = Number(response?.headers.get("retry-after"));
      await sleep(wait > 0 ? Math.min(wait * 1000, 60_000) : retryMs * 2 ** attempt, signal);
    }
  };
}

export async function listModels(provider: Pick<Provider, "format" | "baseUrl" | "apiKey">): Promise<string[]> {
  const response = await fetch(`${provider.baseUrl}/models`, { redirect: "error", headers: headers(provider), signal: AbortSignal.timeout(15_000) }).catch(() => {
    throw new ProviderError("Couldn’t reach the AI provider.");
  });
  if (!response.ok) throw new ProviderError(await readError(response, provider.apiKey));
  const parsed = z.object({ data: z.array(z.object({ id: z.string() })) }).safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new ProviderError("The AI provider didn’t return a list of models.");
  return parsed.data.data.map((m) => m.id.replace(/^models\//, "")).sort();
}

export function providerFromEnv(env = process.env): Provider | undefined {
  if (!env.FIRSTCLICK_MODEL || !env.FIRSTCLICK_BASE_URL) return undefined;
  return providerSchema.parse({
    format: env.FIRSTCLICK_API_FORMAT || "openai",
    baseUrl: env.FIRSTCLICK_BASE_URL,
    model: env.FIRSTCLICK_MODEL,
    apiKey: env.FIRSTCLICK_API_KEY,
    perMinute: env.FIRSTCLICK_PER_MINUTE || undefined,
  });
}
