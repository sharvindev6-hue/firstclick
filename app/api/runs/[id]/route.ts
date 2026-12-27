import type { RunEvent } from "@/run/events";
import { getRun } from "@/run/live";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const run = getRun((await params).id);
  if (!run) return Response.json({ error: "Run not found" }, { status: 404 });
  const encoder = new TextEncoder();
  const from = Number(request.headers.get("last-event-id") ?? -1) + 1;
  let stop = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let index = from;
      const send = (event: RunEvent) => {
        controller.enqueue(encoder.encode(`id: ${index++}\ndata: ${JSON.stringify(event)}\n\n`));
        if (event.type === "finish") {
          stop();
          controller.close();
        }
      };
      const beat = setInterval(() => controller.enqueue(encoder.encode(": waiting\n\n")), 15_000);
      stop = () => {
        clearInterval(beat);
        run.listeners.delete(send);
      };
      run.listeners.add(send);
      run.events.slice(from).forEach(send);
    },
    cancel: () => stop(),
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store", "x-accel-buffering": "no" } });
}

export async function DELETE(_request: Request, { params }: Context) {
  getRun((await params).id)?.stop.abort();
  return new Response(null, { status: 204 });
}
