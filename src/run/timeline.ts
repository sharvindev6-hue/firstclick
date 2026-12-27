import type { Outcome, RunEvent, Walker } from "./events";

export type Beat = RunEvent & { at: number };
type Act = Extract<RunEvent, { type: "act" }>;

const LONGEST_WAIT = 4000;

function shortestWait(event: RunEvent, previous?: RunEvent) {
  const typing = event.type === "act" ? event.action === "type" : previous?.type === "act" && previous.action === "type";
  if (typing) return 380;
  if (event.type === "act") return event.confusion >= 2 ? 1900 : 1300;
  if (event.type === "end") return 700;
  return previous?.type === "act" && previous.confusion >= 2 ? 1500 : 900;
}

/** Gives every event a playback time that is slow enough to watch and skips long waits for the model. */
export function toTimeline(events: RunEvent[]): Beat[] {
  const last = new Map<string, Beat>();
  let spawned = 0;
  let end = 0;
  return events
    .map((event): Beat => {
      if (event.type === "start") return { ...event, at: 0 };
      if (event.type === "finish") return { ...event, at: end + 600 };
      const previous = last.get(event.walker);
      const at =
        event.type === "spawn" || !previous
          ? 500 + spawned++ * 650
          : previous.at + Math.min(LONGEST_WAIT, Math.max(shortestWait(event, previous), event.t - previous.t));
      const beat = { ...event, at };
      last.set(event.walker, beat);
      end = Math.max(end, at);
      return beat;
    })
    .sort((a, b) => a.at - b.at);
}

export interface WalkerState extends Walker {
  index: number;
  spawned: boolean;
  path?: string;
  shot?: string;
  acts: (Act & { shot?: string })[];
  outcome?: Outcome;
  claimedDone: boolean;
  problems: string[];
}
export interface PageState {
  path: string;
  title: string;
  shot: string;
}
export interface World {
  start?: Extract<RunEvent, { type: "start" }>;
  walkers: WalkerState[];
  pages: PageState[];
  finished: boolean;
  error?: string;
}

export function worldAt(beats: Beat[], count: number): World {
  const world: World = { walkers: [], pages: [], finished: false };
  for (const beat of beats.slice(0, count)) {
    if (beat.type === "start") {
      world.start = beat;
      world.walkers = beat.walkers.map((w, index) => ({ ...w, index, spawned: false, acts: [], claimedDone: false, problems: [] }));
      continue;
    }
    if (beat.type === "finish") {
      world.finished = true;
      world.error = beat.error;
      continue;
    }
    const walker = world.walkers.find((w) => w.id === beat.walker);
    if (!walker) continue;
    if (beat.type === "spawn") walker.spawned = true;
    else if (beat.type === "act") walker.acts.push({ ...beat, shot: walker.shot });
    else if (beat.type === "end") Object.assign(walker, { outcome: beat.outcome, claimedDone: beat.claimedDone, problems: beat.problems });
    else {
      Object.assign(walker, { path: beat.path, shot: beat.shot });
      const page = world.pages.find((p) => p.path === beat.path);
      if (page) page.shot = beat.shot;
      else world.pages.push({ path: beat.path, title: beat.title, shot: beat.shot });
    }
  }
  return world;
}

export const isStuckAct = (act: Act) => act.confusion >= 2 || !act.changed;
export const isStuck = (walker: WalkerState) => {
  const last = walker.acts.at(-1);
  return !walker.outcome && !!last && isStuckAct(last);
};

export interface Trouble {
  path: string;
  label?: string;
  walkers: { id: string; thought: string }[];
}

/** Groups moments of confusion, and actions that did nothing, by page and control. */
export function findTrouble(walkers: WalkerState[]): Trouble[] {
  const groups = new Map<string, Trouble>();
  for (const walker of walkers) {
    for (const act of walker.acts.filter(isStuckAct)) {
      const key = `${act.path}\n${act.label ?? ""}`;
      const group = groups.get(key) ?? { path: act.path, label: act.label, walkers: [] };
      if (!group.walkers.some((w) => w.id === walker.id)) group.walkers.push({ id: walker.id, thought: act.thought });
      groups.set(key, group);
    }
  }
  return [...groups.values()].sort((a, b) => b.walkers.length - a.walkers.length);
}
