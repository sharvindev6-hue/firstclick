import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { PERSONAS } from "../src/agent/personas";
import { scriptedDecider } from "../src/agent/scripted";
import type { PastStep } from "../src/agent/decide";
import { TASK } from "../src/task";

/** An OpenAI-compatible server that reads the real prompt and answers with the scripted rules. */
export async function startFakeProvider(port = 0) {
  const past = new Map<string, PastStep[]>();
  const server = createServer(async (request, response) => {
    response.setHeader("content-type", "application/json");
    if (request.headers.authorization !== "Bearer test-key") return void response.writeHead(401).end("{}");
    if (request.url === "/v1/models") return void response.end(JSON.stringify({ data: [{ id: "fake-model" }] }));
    let raw = "";
    for await (const chunk of request) raw += chunk;
    const [system, user] = (JSON.parse(raw).messages as { content: string }[]).map((m) => m.content) as [string, string];
    const persona = PERSONAS.find((p) => system.includes(`The person: ${p.name}.`))!;
    if (user.includes("Nothing yet.")) past.set(persona.id, []);
    const history = past.get(persona.id)!;
    const [, title, path] = /Page: (.*) \((\/.*)\)/.exec(user)!;
    const lines = user.split("On screen:\n")[1]!.split("\n");
    const view = {
      title: title!, path: path!, labels: [],
      lines: lines.filter((l) => l !== "(more above)" && l !== "(more below)"),
      moreAbove: lines.includes("(more above)"), moreBelow: lines.includes("(more below)"),
    };
    const decision = await scriptedDecider({ persona, goal: TASK.goal, person: TASK.person, view, history, signal: new AbortController().signal });
    const ref = "ref" in decision.action ? decision.action.ref : 0;
    const label = /"(.*?)"/.exec(view.lines.find((l) => l.startsWith(`[${ref}]`)) ?? "")?.[1];
    history.push({ path: view.path, decision, label, result: "" });
    const content = `<think>{not json}</think>\n\`\`\`json\n${JSON.stringify(decision)}\n\`\`\``;
    response.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, close: () => server.close() };
}
if (process.argv[1]?.endsWith("fake-provider.ts")) console.log((await startFakeProvider(4010)).url);
