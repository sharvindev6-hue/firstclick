"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, type ComponentRef } from "react";
import { Vector3 } from "three";
import { isStuck, isStuckAct, type World } from "@/run/timeline";
import { Ground } from "./ground";
import { pagePlace, standingPlace } from "./layout";
import { PageScreen } from "./page-screen";
import { Walker } from "./walker";

const LOOK = new Vector3(0, 0.9, -4);
const target = new Vector3();
const camera = new Vector3();

function CameraRig({
  selected,
  positions,
  pages,
  calm,
}: {
  selected?: string;
  pages: number;
  calm: boolean;
  positions: Map<string, Vector3>;
}) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const free = useRef(false);
  const shot = `${selected ?? ""}:${aspect < 1}`;
  const lastShot = useRef("");

  useFrame((state, delta) => {
    if (!controls.current) return;
    if (lastShot.current !== shot) {
      lastShot.current = shot;
      free.current = false;
    }
    if (free.current) return;
    const p = selected && positions.get(selected);
    if (p) {
      target.set(p.x * 1.02, 1.8, p.z - 1);
      const away = new Vector3(-p.x * 0.3, 0, 6 - p.z * 0.35)
        .normalize()
        .multiplyScalar(aspect < 1 ? 11 : 8.5);
      camera.set(p.x + away.x, 3.5, p.z + away.z);
    } else {
      const drift = calm ? 0 : Math.sin(state.clock.elapsedTime * 0.1) * 1.4;
      target.copy(LOOK);
      const wide = Math.min(1, Math.max(0, (pages - 1) / 5));
      target.y = 1.55;
      if (aspect < 1 && positions.size) {
        const group = [...positions.values()];
        target.x = group.reduce((sum, p) => sum + p.x, 0) / group.length;
        target.z = group.reduce((sum, p) => sum + p.z, 0) / group.length - 2;
      }
      camera.set(
        target.x + drift,
        5.4 + wide * 2,
        10 + wide * 8 + Math.max(0, 1.65 - aspect) * 8,
      );
    }
    const ease = 1 - Math.exp(-2.4 * delta);
    state.camera.position.lerp(camera, ease);
    controls.current.target.lerp(target, ease);
    controls.current.update();
  });
  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      minDistance={5}
      maxDistance={36}
      minPolarAngle={0.4}
      maxPolarAngle={1.5}
      onStart={() => {
        free.current = true;
      }}
    />
  );
}

export default function Scene({
  world,
  selected,
  onSelect,
  shotUrl,
  pageName,
  calmMotion,
}: {
  world: World;
  selected?: string;
  onSelect: (id?: string) => void;
  shotUrl: (shot: string) => string;
  pageName: (path: string) => string;
  calmMotion: boolean;
}) {
  const positions = useMemo(() => new Map<string, Vector3>(), []);
  const { pages, walkers } = world;
  const chosen = walkers.find((w) => w.id === selected);
  const talking = new Set(
    walkers
      .filter((w) => !w.outcome && w.acts.length && isStuck(w))
      .slice(0, 1)
      .map((w) => w.id),
  );
  if (!talking.size && !chosen) {
    const latest = walkers
      .filter((w) => w.acts.length && !w.outcome)
      .sort((a, b) => b.acts.at(-1)!.t - a.acts.at(-1)!.t)[0];
    if (latest) talking.add(latest.id);
  }

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 9, 24], fov: 46 }}
      onPointerMissed={() => onSelect(undefined)}
    >
      <hemisphereLight args={["#ffffff", "#ffe9ff", 2.1]} />
      <directionalLight
        position={[-9, 14, 12]}
        intensity={2.1}
        color="#fffdf9"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-20, 20, 18, -18, 1, 50]}
        />
      </directionalLight>
      <Ground />
      {pages.map((page, index) => (
        <PageScreen
          key={page.path}
          page={page}
          label={pageName(page.path)}
          index={index}
          total={pages.length}
          shotUrl={shotUrl(
            chosen?.path === page.path && chosen.shot ? chosen.shot : page.shot,
          )}
          trouble={
            walkers.filter((w) =>
              w.acts.some((a) => a.path === page.path && isStuckAct(a)),
            ).length
          }
          clicks={walkers.flatMap((w) => {
            const act = w.acts.at(-1);
            return act?.x !== undefined &&
              act.y !== undefined &&
              act.path === page.path &&
              act.shot === (chosen?.path === page.path && chosen.shot ? chosen.shot : page.shot) &&
              w.path === page.path &&
              !w.outcome
              ? [
                  {
                    key: `${w.id}-${w.acts.length}`,
                    x: act.x,
                    y: act.y,
                    colour: w.colour,
                    failed: !act.changed,
                  },
                ]
              : [];
          })}
        />
      ))}
      {walkers
        .filter((w) => w.spawned)
        .map((w) => {
          const index = pages.findIndex((p) => p.path === w.path);
          const place = index < 0 ? undefined : pagePlace(index, pages.length);
          return (
            <Walker
              key={w.id}
              walker={w}
              total={walkers.length}
              target={place && standingPlace(place, w.index, walkers.length)}
              faceTurn={place?.turn ?? 0}
              selected={w.id === selected}
              showThought={selected ? w.id === selected : talking.has(w.id)}
              onSelect={() => onSelect(w.id)}
              positions={positions}
              calmMotion={calmMotion}
            />
          );
        })}
      <CameraRig
        pages={pages.length}
        calm={calmMotion}
        selected={selected}
        positions={positions}
      />
    </Canvas>
  );
}
