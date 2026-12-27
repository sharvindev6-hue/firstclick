import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import type { Decide } from "@/agent/decide";
import type { Persona } from "@/agent/personas";
import { walk, type WalkResult } from "@/agent/walk";
import type { Variant } from "@/shop/flaws";
import { openStore } from "@/shop/store";
import { checkOrders, TASK } from "@/task";
import type { NewEvent, RunEvent } from "./events";

export const RUNS_DIR = join(process.cwd(), "runs");

export interface SimulateOptions {
  id?: string;
  origin: string;
  variant: Variant;
  personas: Persona[];
  decide: Decide;
  brain: string;
  scripted: boolean;
  signal: AbortSignal;
  atOnce?: number;
  onEvent?: (event: RunEvent) => void;
}

/** Sends every persona through the shop and writes the events and screenshots to runs/<id>. */
export async function simulate(options: SimulateOptions) {
  const { id = randomUUID(), origin, variant, personas, decide, brain, scripted, signal, atOnce = 6, onEvent } = options;
  const dir = join(RUNS_DIR, id);
  await mkdir(dir, { recursive: true });
  const events: RunEvent[] = [];
  const started = Date.now();
  const emit = (event: NewEvent) => {
    const timed = { ...event, t: Date.now() - started } as RunEvent;
    events.push(timed);
    onEvent?.(timed);
  };
  const saveShot = async (jpeg: Buffer) => {
    const name = `${createHash("sha256").update(jpeg).digest("hex").slice(0, 16)}.jpg`;
    await writeFile(join(dir, name), jpeg);
    return name;
  };

  emit({ type: "start", variant, goal: TASK.goal, brain, scripted, walkers: personas.map(({ id, name, trait, colour }) => ({ id, name, trait, colour })) });
  const results: Record<string, WalkResult> = {};
  let failure: string | undefined;
  const store = openStore();
  try {
    const browser = await chromium.launch();
    try {
      const queue = [...personas];
      const worker = async () => {
        for (let persona = queue.shift(); persona; persona = queue.shift()) {
          const runId = `${id}-${persona.id}`;
          results[persona.id] = await walk({
            browser, persona, decide, emit, saveShot, signal, runId,
            startUrl: `${origin}/shop/${variant}`,
            goal: TASK.goal,
            person: TASK.person,
            check: () => checkOrders(store.forRun(runId)),
          });
        }
      };
      await Promise.all(Array.from({ length: Math.min(atOnce, personas.length) }, worker));
    } finally {
      await browser.close();
    }
  } catch (error) {
    console.error("Run failed:", error);
    failure = "The test browser couldn’t start. Run “npx playwright install chromium” and try again.";
  } finally {
    store.close();
    emit({ type: "finish", error: failure });
    await writeFile(join(dir, "events.json"), JSON.stringify(events));
  }
  return { id, dir, events, results };
}
