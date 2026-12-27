import type { Action } from "@/agent/decision";
import type { Variant } from "@/shop/flaws";

export interface Walker {
  id: string;
  name: string;
  trait: string;
  colour: string;
}
export type Outcome = "finished" | "wrong_result" | "gave_up" | "out_of_steps" | "error" | "stopped";

export type RunEvent = { t: number } & (
  | { type: "start"; variant: Variant; goal: string; brain: string; scripted: boolean; walkers: Walker[] }
  | { type: "spawn"; walker: string }
  | { type: "view"; walker: string; path: string; title: string; shot: string }
  | {
      type: "act";
      walker: string;
      path: string;
      action: Action["type"];
      label?: string;
      text?: string;
      x?: number;
      y?: number;
      thought: string;
      confusion: number;
      changed: boolean;
    }
  | { type: "end"; walker: string; outcome: Outcome; claimedDone: boolean; problems: string[] }
  | { type: "finish"; error?: string }
);
type WithoutTime<T> = T extends unknown ? Omit<T, "t"> : never;
export type NewEvent = WithoutTime<RunEvent>;
