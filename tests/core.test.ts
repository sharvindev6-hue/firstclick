import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { parseDecision } from "@/agent/decision";
import { connect, providerFromEnv, providerSchema, type Provider } from "@/agent/provider";
import type { RunEvent } from "@/run/events";
import { findTrouble, toTimeline, worldAt } from "@/run/timeline";
import { orderSchema, type Order } from "@/shop/order";
import { checkOrders, TASK } from "@/task";

const good: Order = {
  variant: "a",
  items: [{ productId: "drizzle", colour: "moss", size: "M", quantity: 1 }],
  delivery: "standard",
  protectionPlan: false,
  contact: TASK.person,
};

describe("order check", () => {
  it("accepts the right order, with or without spaces in the phone number", () => {
    expect(checkOrders([good])).toEqual([]);
    expect(checkOrders([{ ...good, contact: { ...good.contact, phone: "5550142788" } }])).toEqual([]);
  });
  it.each([
    ["no order", []],
    ["two orders", [good, good]],
    ["protection plan", [{ ...good, protectionPlan: true }]],
    ["wrong size", [{ ...good, items: [{ ...good.items[0]!, size: "L" }] }]],
    ["express delivery", [{ ...good, delivery: "express" as const }]],
    ["wrong address", [{ ...good, contact: { ...good.contact, address: "1 Elm Road" } }]],
  ])("rejects %s", (_, orders) => expect(checkOrders(orders as Order[])).toHaveLength(1));
  it("rejects colours a product doesn’t come in", () => {
    expect(orderSchema.safeParse({ ...good, items: [{ ...good.items[0]!, colour: "stone" }] }).success).toBe(false);
  });
});

describe("model replies", () => {
  it("finds the action after reasoning and inside a code fence", () => {
    const reply = '<think>{"a":1}</think>Sure:\n```json\n{"thought":"Go {now}","confusion":1,"action":{"type":"click","ref":"3"}}\n```';
    expect(parseDecision(reply)).toEqual({ thought: "Go {now}", confusion: 1, action: { type: "click", ref: 3 } });
  });
  it.each(["", "I will click", '{"thought":"x","action":{"type":"pay"}}'])("rejects %j", (reply) => expect(() => parseDecision(reply)).toThrow());
});

describe("AI providers", () => {
  let close = () => {};
  afterEach(() => close());
  const serve = async (handler: RequestListener, extra: Partial<Provider> = {}) => {
    const server = createServer(handler);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    close = () => server.close();
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/`;
    return connect(providerSchema.parse({ format: "openai", baseUrl, model: "m", apiKey: "secret-key", perMinute: 1000, ...extra }), { retryMs: 1 });
  };
  const prompt = { system: "s", user: "u" };
  const signal = new AbortController().signal;

  it("speaks the OpenAI format and retries when busy", async () => {
    let calls = 0;
    const complete = await serve((request, response) => {
      expect(request.url).toBe("/v1/chat/completions");
      expect(request.headers.authorization).toBe("Bearer secret-key");
      if (++calls === 1) return void response.writeHead(503).end();
      response.end(JSON.stringify({ choices: [{ message: { content: "hi" } }] }));
    });
    expect(await complete(prompt, signal)).toBe("hi");
    expect(calls).toBe(2);
  });
  it("speaks the Anthropic format", async () => {
    const complete = await serve((request, response) => {
      expect(request.url).toBe("/v1/messages");
      expect(request.headers["x-api-key"]).toBe("secret-key");
      response.end(JSON.stringify({ content: [{ type: "thinking" }, { type: "text", text: "hi" }] }));
    }, { format: "anthropic" });
    expect(await complete(prompt, signal)).toBe("hi");
  });
  it("never repeats the key in an error", async () => {
    const complete = await serve((_, response) => void response.writeHead(400).end("bad key secret-key"));
    await expect(complete(prompt, signal)).rejects.toThrow("bad key [key]");
  });
  it("reads a saved connection only when it is complete", () => {
    const env = (values: Record<string, string>) => values as unknown as NodeJS.ProcessEnv;
    expect(providerFromEnv(env({ FIRSTCLICK_API_KEY: "k" }))).toBeUndefined();
    expect(providerFromEnv(env({ FIRSTCLICK_BASE_URL: "https://x.test/v1", FIRSTCLICK_MODEL: "m" }))).toMatchObject({ format: "openai", perMinute: 35 });
  });
});

describe("playback", () => {
  const act = (walker: string, t: number, confusion: number): RunEvent => ({ t, type: "act", walker, path: "/p", action: "click", label: "Buy", thought: "Hm", confusion, changed: true });
  const events: RunEvent[] = [
    { t: 0, type: "start", variant: "b", goal: "g", brain: "m", scripted: false, walkers: ["a", "b"].map((id) => ({ id, name: id, trait: "", colour: "#fff" })) },
    { t: 1, type: "spawn", walker: "a" },
    { t: 1, type: "spawn", walker: "b" },
    { t: 5, type: "view", walker: "a", path: "/p", title: "P", shot: "1.jpg" },
    { t: 60_000, type: "act", walker: "a", path: "/p", action: "click", label: "Buy", thought: "Stuck", confusion: 3, changed: false },
    act("b", 60_001, 2),
    { t: 60_002, type: "end", walker: "a", outcome: "gave_up", claimedDone: false, problems: [] },
  ];
  it("shortens long waits and keeps each walker’s events in order", () => {
    const beats = toTimeline(events);
    expect(beats.at(-1)!.at).toBeLessThan(10_000);
    expect(beats.filter((b) => "walker" in b && b.walker === "a").map((b) => b.type)).toEqual(["spawn", "view", "act", "end"]);
  });
  it("does not move earlier events when new ones arrive", () => {
    const times = (list: RunEvent[]) => new Map(toTimeline(list).map((b) => [`${b.type}${b.t}${"walker" in b ? b.walker : ""}`, b.at]));
    const all = times(events);
    for (const [key, at] of times(events.slice(0, 5))) expect(all.get(key)).toBe(at);
  });
  it("groups people who got stuck on the same control", () => {
    const world = worldAt(toTimeline(events), events.length);
    expect(findTrouble(world.walkers)).toMatchObject([{ path: "/p", label: "Buy", walkers: [{ id: "a" }, { id: "b" }] }]);
  });
});
