"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RunEvent } from "@/run/events";
import { toTimeline, worldAt } from "@/run/timeline";

type Source = { kind: "example" } | { kind: "live"; id: string };

export function useRun() {
  const [source, setSource] = useState<Source>({ kind: "example" });
  const [events, setEvents] = useState<RunEvent[]>([]);
  const [problem, setProblem] = useState("");
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const clock = useRef(0);

  useEffect(() => {
    let current = true;
    setEvents([]);
    setProblem("");
    clock.current = 0;
    setTime(0);
    setPlaying(true);
    if (source.kind === "example") {
      fetch("/example/events.json")
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((loaded: RunEvent[]) => current && setEvents(loaded))
        .catch(
          () =>
            current &&
            setProblem(
              "The example couldn’t load. Refresh the page to try again.",
            ),
        );
      return () => {
        current = false;
      };
    }
    const stream = new EventSource(`/api/runs/${source.id}`);
    stream.onmessage = (message) => {
      const event = JSON.parse(message.data) as RunEvent;
      setEvents((all) => [...all, event]);
      if (event.type === "finish") stream.close();
    };
    stream.onerror = () => {
      if (stream.readyState === EventSource.CLOSED)
        setProblem("The connection to this run was lost.");
    };
    return () => stream.close();
  }, [source]);

  const beats = useMemo(() => toTimeline(events), [events]);
  const end = beats.at(-1)?.at ?? 0;

  const advancing = playing && time < end;
  useEffect(() => {
    if (!advancing) return;
    let frame = 0;
    let last = performance.now();
    let shown = 0;
    const tick = (now: number) => {
      clock.current = Math.min(end, clock.current + Math.min(now - last, 100));
      last = now;
      if (now - shown > 90 || clock.current === end) {
        shown = now;
        setTime(clock.current);
      }
      if (clock.current < end) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [advancing, end]);

  const seek = useCallback((to: number) => {
    clock.current = to;
    setTime(to);
  }, []);

  const count = beats.findLastIndex((b) => b.at <= time) + 1;
  const world = useMemo(() => worldAt(beats, count), [beats, count]);
  const complete = events.at(-1)?.type === "finish";
  return {
    source,
    setSource,
    beats,
    world,
    time,
    end,
    playing,
    setPlaying,
    seek,
    problem,
    complete,
  };
}
