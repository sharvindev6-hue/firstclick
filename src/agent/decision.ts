import { z } from "zod";

const ref = z.coerce.number().int().positive();

export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("click"), ref }),
  z.object({ type: z.literal("type"), ref, text: z.string().max(500) }),
  z.object({ type: z.literal("select"), ref, text: z.string().max(200) }),
  z.object({ type: z.literal("scroll"), direction: z.enum(["up", "down"]) }),
  z.object({ type: z.literal("back") }),
  z.object({ type: z.literal("done") }),
  z.object({ type: z.literal("give_up") }),
]);
export type Action = z.infer<typeof actionSchema>;

export const decisionSchema = z.object({
  thought: z.string().trim().min(1).transform((t) => t.slice(0, 280)),
  confusion: z.coerce.number().int().min(0).max(3).catch(0),
  action: actionSchema,
});
export type Decision = z.infer<typeof decisionSchema>;

/** Finds the first complete JSON object in a model reply, ignoring reasoning blocks and code fences. */
export function parseDecision(reply: string): Decision {
  const text = reply.replace(/<think>[\s\S]*?<\/think>/g, "");
  for (let start = text.indexOf("{"); start !== -1; start = text.indexOf("{", start + 1)) {
    let depth = 0;
    let quoted = false;
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === "\\") i++;
        else if (c === '"') quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) {
        try {
          const parsed = decisionSchema.safeParse(JSON.parse(text.slice(start, i + 1)));
          if (parsed.success) return parsed.data;
        } catch {}
        break;
      }
    }
  }
  throw new Error("The model did not reply with a valid action");
}
