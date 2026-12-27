import { join } from "node:path";
import type { Browser, Page } from "playwright";
import type { NewEvent, Outcome } from "@/run/events";
import { RUN_COOKIE } from "@/shop/store";
import type { Decide, PastStep, View } from "./decide";
import type { Action } from "./decision";
import type { Persona } from "./personas";
import { ProviderError } from "./provider";

export const VIEWPORT = { width: 1120, height: 760 };
const OBSERVER = join(process.cwd(), "src/agent/observe.browser.js");

interface Target { x: number; y: number; label: string; tag: string; disabled: boolean }
interface PageApi {
  view(): Omit<View, "path" | "title">;
  target(ref: number): Target | null;
  select(ref: number, text: string): boolean;
}
declare global {
  interface Window { __firstclick: PageApi }
}

export interface WalkOptions {
  browser: Browser;
  startUrl: string;
  runId: string;
  persona: Persona;
  goal: string;
  person: Record<string, string>;
  decide: Decide;
  check: () => string[];
  emit: (event: NewEvent) => void;
  saveShot: (jpeg: Buffer) => Promise<string>;
  signal: AbortSignal;
  maxSteps?: number;
}

export interface WalkResult { outcome: Outcome; claimedDone: boolean; problems: string[] }

async function settle(page: Page) {
  await page.waitForLoadState("load", { timeout: 10_000 }).catch(() => {});
  await page.waitForLoadState("networkidle", { timeout: 1500 }).catch(() => {});
  await page.waitForTimeout(150);
}

async function look(page: Page): Promise<View> {
  const view = await page.evaluate(() => window.__firstclick.view());
  return { ...view, path: new URL(page.url()).pathname, title: await page.title() };
}

const fingerprint = (view: View) => JSON.stringify([view.path, view.lines, view.moreAbove, view.moreBelow]);

async function act(page: Page, action: Action): Promise<{ target?: Target; problem?: string }> {
  switch (action.type) {
    case "scroll":
      await page.mouse.wheel(0, (action.direction === "down" ? 1 : -1) * VIEWPORT.height * 0.75);
      return {};
    case "back":
      return (await page.goBack({ timeout: 10_000 }).catch(() => null)) ? {} : { problem: "There was no earlier page." };
    case "click":
    case "type":
    case "select": {
      const target = await page.evaluate((ref) => window.__firstclick.target(ref), action.ref);
      if (!target) return { problem: `There is nothing numbered ${action.ref} on screen.` };
      if (target.disabled) return { target, problem: "That control is disabled." };
      if (action.type === "select") {
        const chosen = await page.evaluate(([ref, text]) => window.__firstclick.select(ref, text), [action.ref, action.text] as const);
        return chosen ? { target } : { target, problem: "That choice doesn’t exist." };
      }
      if (action.type === "type" && !["input", "textarea"].includes(target.tag)) return { target, problem: "You can’t type there." };
      await page.mouse.click(target.x, target.y);
      if (action.type === "type") {
        await page.keyboard.press("ControlOrMeta+A");
        await page.keyboard.press("Delete");
        await page.keyboard.type(action.text);
      }
      return { target };
    }
    default:
      return {};
  }
}

export async function walk(options: WalkOptions): Promise<WalkResult> {
  const { browser, startUrl, runId, persona, goal, person, decide, check, emit, saveShot, signal, maxSteps = 40 } = options;
  const origin = new URL(startUrl).origin;
  const context = await browser.newContext({ viewport: VIEWPORT, reducedMotion: "reduce" });
  const history: PastStep[] = [];
  const finish = (outcome: Outcome, claimedDone = false, problems: string[] = []): WalkResult => {
    emit({ type: "end", walker: persona.id, outcome, claimedDone, problems });
    return { outcome, claimedDone, problems };
  };

  try {
    await context.addCookies([{ name: RUN_COOKIE, value: runId, url: origin }]);
    await context.addInitScript({ path: OBSERVER });
    // AI users stay on the site under test.
    await context.route("**/*", (route) => (new URL(route.request().url()).origin === origin ? route.continue() : route.abort()));
    const page = await context.newPage();
    page.on("dialog", (dialog) => void dialog.dismiss().catch(() => {}));
    emit({ type: "spawn", walker: persona.id });
    await page.goto(startUrl, { timeout: 30_000 });
    await settle(page);

    const show = async (view: View) => {
      const shot = await saveShot(await page.screenshot({ type: "jpeg", quality: 65 }));
      emit({ type: "view", walker: persona.id, path: view.path, title: view.title, shot });
    };
    let view = await look(page);
    await show(view);

    for (let step = 0; step < maxSteps; step++) {
      signal.throwIfAborted();
      const decision = await decide({ persona, goal, person, view, history, signal });
      signal.throwIfAborted();
      const { action, thought, confusion } = decision;
      const before = view;
      const { target, problem } = await act(page, action);
      const ending = action.type === "done" || action.type === "give_up";
      if (!ending) {
        await settle(page);
        view = await look(page);
      }
      const changed = fingerprint(view) !== fingerprint(before);
      emit({
        type: "act",
        walker: persona.id,
        path: before.path,
        action: action.type,
        label: target?.label,
        text: "text" in action ? action.text : undefined,
        x: target && target.x / VIEWPORT.width,
        y: target && target.y / VIEWPORT.height,
        thought,
        confusion,
        changed: ending || changed,
      });
      if (ending) {
        const problems = check();
        if (!problems.length) return finish("finished", action.type === "done");
        return finish(action.type === "done" ? "wrong_result" : "gave_up", action.type === "done", problems);
      }
      if (changed) await show(view);
      const result = problem ?? (changed ? (view.path !== before.path ? `Now on ${view.path}.` : "The page changed.") : "Nothing changed on screen.");
      history.push({ path: before.path, decision, label: target?.label, result });
    }
    const problems = check();
    return problems.length ? finish("out_of_steps", false, problems) : finish("finished");
  } catch (error) {
    if (signal.aborted) return finish("stopped");
    if (error instanceof ProviderError) return finish("error", false, [error.message]);
    console.error(`Walk failed for ${persona.id}:`, error);
    return finish("error", false, [error instanceof Error && error.message.startsWith("The model") ? `${error.message}.` : "The browser stopped unexpectedly."]);
  } finally {
    await context.close().catch(() => {});
  }
}
