import { randomUUID } from "node:crypto";
import type { RunEvent } from "./events";
import { simulate, type SimulateOptions } from "./simulate";

interface LiveRun {
  events: RunEvent[];
  finished: boolean;
  listeners: Set<(event: RunEvent) => void>;
  stop: AbortController;
}

const shared = globalThis as unknown as { firstclickRuns?: Map<string, LiveRun> };
const runs = (shared.firstclickRuns ??= new Map());
const KEEP = 20;

export const getRun = (id: string) => runs.get(id);
export const isBusy = () => [...runs.values()].some((run) => !run.finished);

export function startRun(options: Omit<SimulateOptions, "id" | "signal" | "onEvent">) {
  const id = randomUUID();
  const run: LiveRun = { events: [], finished: false, listeners: new Set(), stop: new AbortController() };
  runs.set(id, run);
  for (const old of [...runs.keys()].slice(0, -KEEP)) runs.delete(old);
  void simulate({
    ...options,
    id,
    signal: run.stop.signal,
    onEvent(event) {
      run.events.push(event);
      run.listeners.forEach((listener) => listener(event));
    },
  })
    .catch((error) => console.error("Run failed:", error))
    .finally(() => {
      run.finished = true;
    });
  return id;
}
