"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { Outcome } from "@/run/events";
import {
  findTrouble,
  isStuck,
  isStuckAct,
  type WalkerState,
  type World,
} from "@/run/timeline";
import { DotField } from "./ground";
import { Setup } from "./setup";
import { useRun } from "./use-run";

const Scene = dynamic(() => import("./scene"), {
  ssr: false,
  loading: () => <p className="loading">Setting up the space…</p>,
});

const OUTCOMES: Record<Outcome, string> = {
  finished: "Finished",
  wrong_result: "Wrong order",
  gave_up: "Gave up",
  out_of_steps: "Ran out of steps",
  error: "Stopped by an error",
  stopped: "Stopped",
};
const PAGE_NAMES: Record<string, string> = {
  "": "Home",
  "c/rain": "Rain jackets",
  "c/fleece": "Fleeces",
  "c/packs": "Backpacks",
  bag: "Bag",
  checkout: "Checkout",
  done: "Order confirmed",
  "p/drizzle": "Drizzle jacket",
  "p/downpour": "Downpour jacket",
  "p/hearth": "Hearth Fleece",
  "p/ember": "Ember Fleece",
  "p/daytrip": "Daytrip Pack",
  "p/overnight": "Overnight Pack",
};
const pageName = (path: string) =>
  PAGE_NAMES[path.replace(/^\/shop\/[ab]\/?/, "")] ?? path;

const statusOf = (w: WalkerState) =>
  w.outcome
    ? OUTCOMES[w.outcome]
    : !w.spawned
      ? "Arriving"
      : isStuck(w)
        ? "Stuck"
        : w.path
          ? pageName(w.path)
          : "Arriving";
const tone = (w: WalkerState) =>
  w.outcome === "finished" ? "good" : w.outcome || isStuck(w) ? "bad" : "";
const ACTIONS = {
  click: "Clicked",
  type: "Typed in",
  select: "Chose from",
  scroll: "Scrolled",
  back: "Went back",
  done: "Said they were done",
  give_up: "Left the site",
} as const;

function useCalmMotion() {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setCalm(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return calm;
}

function Diary({
  walker,
  shotUrl,
  onClose,
}: {
  walker: WalkerState;
  shotUrl: (shot: string) => string;
  onClose: () => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [walker.acts.length, walker.id]);
  return (
    <aside className="panel diary" aria-label={`${walker.name}’s visit`}>
      <header>
        <div>
          <h2>
            <i style={{ background: walker.colour }} />
            {walker.name}
          </h2>
          <p>{walker.trait}</p>
        </div>
        <button type="button" className="plain" onClick={onClose}>
          Close
        </button>
      </header>
      {walker.shot && (
        <img
          src={shotUrl(walker.shot)}
          width={1120}
          height={760}
          alt={`What ${walker.name} sees: ${pageName(walker.path ?? "")}`}
        />
      )}
      <ol ref={list} tabIndex={0} aria-label="Thoughts and actions">
        {walker.acts.map((act, i) => (
          <li key={i} className={isStuckAct(act) ? "bad" : ""}>
            <q>{act.thought}</q>
            <span>
              {ACTIONS[act.action]}
              {act.label ? ` “${act.label}”` : ""}
              {!act.changed && ". Nothing happened."}
            </span>
          </li>
        ))}
      </ol>
      {walker.outcome && (
        <p className={`verdict ${tone(walker)}`}>
          <strong>{OUTCOMES[walker.outcome]}.</strong>{" "}
          {walker.problems.join(". ")}
          {walker.outcome === "wrong_result" &&
            `. ${walker.name} thought it had worked.`}
        </p>
      )}
    </aside>
  );
}

function Results({
  world,
  onSelect,
  onClose,
}: {
  world: World;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const trouble = findTrouble(world.walkers);
  const finished = world.walkers.filter((w) => w.outcome === "finished").length;
  return (
    <aside className="panel results" aria-label="Results">
      <header>
        <h2>
          {finished} of {world.walkers.length} got the right order
        </h2>
        <button type="button" className="plain" onClick={onClose}>
          Close
        </button>
      </header>
      <p className="note">
        {world.start?.scripted
          ? "This example follows fixed rules, so it shows how FirstClick works, not how an AI or a person would behave."
          : "These are AI predictions. They haven’t been checked with real people yet."}
      </p>
      {world.error && <p className="problem">{world.error}</p>}
      {trouble.length > 0 && <h3>Where they got stuck</h3>}
      <ul>
        {trouble.map((t) => (
          <li key={`${t.path}-${t.label}`}>
            <strong>
              {pageName(t.path)}
              {t.label ? `: “${t.label}”` : ""}
            </strong>
            <q>{t.walkers[0]!.thought}</q>
            <span className="faces">
              {t.walkers.map(({ id }) => {
                const w = world.walkers.find((x) => x.id === id)!;
                return (
                  <button
                    key={id}
                    type="button"
                    className="plain"
                    onClick={() => onSelect(id)}
                  >
                    <i style={{ background: w.colour }} />
                    {w.name}
                  </button>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
      {!trouble.length && !world.error && <p>Nobody got stuck.</p>}
    </aside>
  );
}

export function Stage({ savedModel }: { savedModel?: string }) {
  const run = useRun();
  const { world, source, beats, time, end } = run;
  const [selected, setSelected] = useState<string>();
  const [panel, setPanel] = useState<"setup" | "results">();
  const calmMotion = useCalmMotion();
  const chosen = world.walkers.find((w) => w.id === selected);
  const live = source.kind === "live" && !run.complete;
  const shotUrl = (shot: string) =>
    source.kind === "example"
      ? `/example/${shot}`
      : `/api/runs/${source.id}/shots/${shot}`;

  useEffect(() => {
    if (world.finished) setPanel((p) => p ?? "results");
  }, [world.finished]);

  const select = (id?: string) => {
    setSelected(id);
    if (id) setPanel(undefined);
  };
  const open = (next: "setup" | "results") => {
    setSelected(undefined);
    setPanel(next);
  };

  return (
    <div className="stage">
      <DotField />
      <div className="space" aria-hidden="true">
        <Scene
          key={source.kind === "live" ? source.id : "demo"}
          world={world}
          selected={selected}
          onSelect={select}
          shotUrl={shotUrl}
          pageName={pageName}
          calmMotion={calmMotion}
        />
      </div>
      <header className="top">
        <div>
          <h1>
            <span className="mark" aria-hidden>
              {Array.from({ length: 9 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    background: [
                      "#ff5340",
                      "#ff9d11",
                      "#ffca00",
                      "#00ce92",
                      "#08acec",
                      "#406aff",
                      "#9060ff",
                      "#ee69c5",
                      "#151519",
                    ][i],
                  }}
                />
              ))}
            </span>
            FirstClick
          </h1>
          <p>Watch shoppers try to buy a green jacket.</p>
        </div>
        <div className="actions">
          {live ? (
            <button
              type="button"
              onClick={() =>
                void fetch(`/api/runs/${source.id}`, { method: "DELETE" })
              }
            >
              Stop the run
            </button>
          ) : (
            <>
              {source.kind === "live" && (
                <button
                  type="button"
                  className="quiet"
                  onClick={() => {
                    select();
                    setPanel(undefined);
                    run.setSource({ kind: "example" });
                  }}
                >
                  Show the example
                </button>
              )}
              <button type="button" onClick={() => open("setup")}>
                Send in AI users
              </button>
            </>
          )}
        </div>
      </header>

      {run.problem && (
        <p className="problem banner" role="alert">
          {run.problem}
        </p>
      )}
      {chosen ? (
        <Diary walker={chosen} shotUrl={shotUrl} onClose={() => select()} />
      ) : panel === "setup" ? (
        <Setup
          savedModel={savedModel}
          onClose={() => setPanel(undefined)}
          onStart={(id) => {
            select();
            setPanel(undefined);
            run.setSource({ kind: "live", id });
          }}
        />
      ) : panel === "results" && world.finished ? (
        <Results
          world={world}
          onSelect={select}
          onClose={() => setPanel(undefined)}
        />
      ) : null}

      <footer className="deck">
        <ul className="roster">
          {world.walkers.map((w) => (
            <li key={w.id}>
              <button
                type="button"
                aria-pressed={w.id === selected}
                onClick={() => select(w.id === selected ? undefined : w.id)}
              >
                <i className="mini" style={{ background: w.colour }}>
                  <em />
                </i>
                <b>{w.name}</b>
                <span className={tone(w)}>{statusOf(w)}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="player">
          <button
            type="button"
            onClick={() => {
              if (time >= end && !live) {
                run.seek(0);
                setPanel(undefined);
                run.setPlaying(true);
              } else run.setPlaying(!run.playing);
            }}
          >
            {time >= end && end > 0 && !live
              ? "Replay"
              : run.playing
                ? "Pause"
                : "Play"}
          </button>
          <div className="track">
            <div className="ticks" aria-hidden="true">
              {end > 0 &&
                beats.map((b, i) =>
                  b.type === "act" && isStuckAct(b) ? (
                    <i key={i} style={{ left: `${(b.at / end) * 100}%` }} />
                  ) : null,
                )}
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, end)}
              value={time}
              step={50}
              aria-label="Position in the run"
              onChange={(e) => run.seek(Number(e.target.value))}
            />
          </div>
          <p>
            {source.kind === "example"
              ? "Scripted demo"
              : `${live ? "Live, " : ""}${world.start?.brain ?? "starting"}`}
          </p>
          {world.finished && panel !== "results" && (
            <button type="button" onClick={() => open("results")}>
              Results
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
