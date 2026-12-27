import { parseArgs } from "node:util";
import { modelDecider } from "../src/agent/decide";
import { PERSONAS } from "../src/agent/personas";
import { connect, providerFromEnv } from "../src/agent/provider";
import { scriptedDecider } from "../src/agent/scripted";
import { simulate } from "../src/run/simulate";
import { isVariant } from "../src/shop/flaws";

const { values } = parseArgs({
  options: {
    runs: { type: "string", default: "10" },
    need: { type: "string", default: "8" },
    shop: { type: "string", default: "a" },
    url: { type: "string", default: "http://localhost:3000" },
    scripted: { type: "boolean", default: false },
  },
});
const runs = Number(values.runs);
if (!isVariant(values.shop) || !Number.isInteger(runs) || runs < 1) throw new Error("Use --shop a or b, and a whole number for --runs");
const provider = values.scripted ? undefined : providerFromEnv();
if (!provider && !values.scripted) {
  console.error("Set FIRSTCLICK_BASE_URL, FIRSTCLICK_MODEL and FIRSTCLICK_API_KEY in .env.local first.");
  process.exit(2);
}

const decide = provider ? modelDecider(connect(provider)) : scriptedDecider;
let passed = 0;
let errors = 0;
for (let i = 0; i < runs; i++) {
  const persona = PERSONAS[i % PERSONAS.length]!;
  const { id, results } = await simulate({
    origin: values.url, variant: values.shop, personas: [persona], decide,
    brain: provider?.model ?? "Scripted rules", scripted: !provider, signal: new AbortController().signal,
  });
  const result = results[persona.id]!;
  if (result.outcome === "finished") passed++;
  if (result.outcome === "error") errors++;
  console.log(`${i + 1}/${runs} ${persona.name}: ${result.outcome}${result.problems.length ? ` (${result.problems.join("; ")})` : ""} [${id}]`);
}
console.log(`\n${passed} of ${runs} finished correctly, checked against the saved orders. ${errors} failed because of an error.`);
if (values.scripted) console.log("These runs used fixed rules, not an AI model.");
process.exit(passed >= Number(values.need) ? 0 : 1);
