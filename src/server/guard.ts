import { PRESETS } from "@/agent/provider";
/** Stops other websites from starting runs, and spending API credit, through a visitor's browser. */
export function rejectOtherSites(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none")
    return Response.json(
      { error: "Not allowed from another site." },
      { status: 403 },
    );
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return Response.json({ error: "Send JSON." }, { status: 415 });
}

export function rejectUnknownProvider(url: string) {
  const custom = process.env.FIRSTCLICK_ALLOWED_URLS?.split(",").map((value) =>
    value.trim().replace(/\/+$/, ""),
  );
  if (!PRESETS.some((p) => p.baseUrl === url) && !custom?.includes(url)) {
    return Response.json(
      {
        error:
          "Add this trusted base URL to FIRSTCLICK_ALLOWED_URLS in .env.local and restart FirstClick.",
      },
      { status: 403 },
    );
  }
}
