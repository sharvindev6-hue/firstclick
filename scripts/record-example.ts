import { cp, rm } from "node:fs/promises";
import { PERSONAS } from "../src/agent/personas";
import { scriptedDecider } from "../src/agent/scripted";
import { simulate } from "../src/run/simulate";

const { dir, results, events } = await simulate({
  origin: process.argv[2] ?? "http://localhost:3000",
  variant: "b",
  personas: PERSONAS,
  decide: scriptedDecider,
  brain: "Scripted rules",
  scripted: true,
  signal: new AbortController().signal,
});
if (events.some(e => e.type === "finish" && e.error) ||
    PERSONAS.some(p => !results[p.id] || results[p.id]?.outcome === "error")) {
  throw new Error("Recording failed. Keeping the previous example.");
}
await rm("public/example", { recursive: true, force: true });
await cp(dir, "public/example", { recursive: true });
console.log(Object.fromEntries(Object.entries(results).map(([id, r]) => [id, r.outcome])));
