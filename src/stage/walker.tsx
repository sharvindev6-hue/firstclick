import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  InstancedMesh,
  MathUtils,
  Object3D,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type Points,
  type PointsMaterial,
  type Vector3Tuple,
} from "three";
import { isStuck, type WalkerState } from "@/run/timeline";
import { Figure, type Mood } from "./figure";
import { arrivalPlace } from "./layout";

const { damp, clamp } = MathUtils;
const DOTS = 90;
const PRINTS = 36;
const ARRIVE = 1.5;
const dummy = new Object3D();
const goal = new Vector3();

export function moodOf(walker: WalkerState): Mood {
  if (walker.outcome === "finished") return "happy";
  if (walker.outcome === "wrong_result" || walker.outcome === "out_of_steps")
    return "wrong";
  if (walker.outcome) return "left";
  return isStuck(walker) ? "stuck" : "calm";
}

/** Grains rise from the ground and close in to form the body. */
function Arrival({ colour }: { colour: string }) {
  const points = useRef<Points>(null);
  const ring = useRef<Mesh>(null);
  const age = useRef(0);
  const seeds = useMemo(
    () =>
      Array.from({ length: DOTS }, (_, i) => ({
        a: i * 2.399,
        r: 1.1 + ((i * 17) % 10) / 9,
        h: (i / DOTS) * 1.5,
        wait: ((i * 7) % 10) / 22,
      })),
    [],
  );
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(DOTS * 3), 3),
    );
    return g;
  }, []);
  useFrame((_, delta) => {
    if (!points.current || !ring.current) return;
    age.current += delta;
    const p = age.current / ARRIVE;
    const done = p > 1.3;
    points.current.visible = ring.current.visible = !done;
    if (done) return;
    const position = geometry.attributes.position as BufferAttribute;
    seeds.forEach((s, i) => {
      const k = clamp((p - s.wait) / 0.6, 0, 1);
      const pull = 1 - (1 - k) ** 3;
      const r = s.r * (1 - pull) + 0.3 * pull;
      const a = s.a + pull * 4;
      position.setXYZ(i, Math.cos(a) * r, 0.05 + s.h * pull, Math.sin(a) * r);
    });
    position.needsUpdate = true;
    (points.current.material as PointsMaterial).opacity = clamp(
      (1.3 - p) * 2.2,
      0,
      1,
    );
    ring.current.scale.setScalar(0.4 + p * 1.3);
    (ring.current.material as MeshBasicMaterial).opacity =
      clamp(1 - p * 0.8, 0, 1) * 0.8;
  });
  return (
    <>
      <points ref={points} geometry={geometry} frustumCulled={false}>
        <pointsMaterial
          color={colour}
          size={0.11}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </points>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.03}>
        <ringGeometry args={[0.72, 0.8, 48]} />
        <meshBasicMaterial color={colour} transparent toneMapped={false} />
      </mesh>
    </>
  );
}

export function Walker({
  walker,
  total,
  target,
  faceTurn,
  selected,
  showThought,
  onSelect,
  positions,
  calmMotion,
}: {
  walker: WalkerState;
  total: number;
  target?: Vector3Tuple;
  faceTurn: number;
  selected: boolean;
  showThought: boolean;
  onSelect: () => void;
  positions: Map<string, Vector3>;
  calmMotion: boolean;
}) {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const prints = useRef<InstancedMesh>(null);
  const walking = useRef(0);
  const age = useRef(0);
  const trail = useRef({
    next: 0,
    travelled: 0,
    marks: [] as { x: number; z: number; turn: number; born: number }[],
  });
  const home = useMemo(
    () => arrivalPlace(walker.index, total),
    [walker.index, total],
  );
  const mood = moodOf(walker);

  useFrame(({ clock }, delta) => {
    if (!root.current || !body.current || !prints.current) return;
    const step = Math.min(delta, 0.15);
    age.current += step;
    const grown = calmMotion ? 1 : clamp((age.current - 0.75) / 0.6, 0, 1);
    body.current.scale.set(
      grown * 1.58,
      grown * 1.42 * (1 + Math.sin(grown * Math.PI) * 0.25),
      grown * 1.58,
    );

    goal.set(...(target && grown === 1 ? target : home));
    const p = root.current.position;
    const dx = goal.x - p.x;
    const dz = goal.z - p.z;
    const gap = Math.hypot(dx, dz);
    if (calmMotion) p.copy(goal);
    else if (gap > 0.02) {
      const move = Math.min(gap, step * clamp(gap * 2.6, 0.7, 9));
      p.x += (dx / gap) * move;
      p.z += (dz / gap) * move;
      trail.current.travelled += move;
    }
    const moving = !calmMotion && gap > 0.35;
    walking.current = damp(walking.current, moving ? 1 : 0, 9, step);

    // At a page, people look at the screen. When stuck or finished they turn round to face us.
    const facing = moving
      ? Math.atan2(dx, dz)
      : -Math.atan2(p.x, 17 - p.z) + (walker.index % 2 ? 0.18 : -0.18);
    const turn = Math.atan2(
      Math.sin(facing - root.current.rotation.y),
      Math.cos(facing - root.current.rotation.y),
    );
    root.current.rotation.y += turn * (1 - Math.exp(-8 * step));

    const now = clock.elapsedTime;
    if (moving && trail.current.travelled > 0.42) {
      const side = trail.current.next % 2 ? 0.13 : -0.13;
      const a = Math.atan2(dx, dz);
      trail.current.marks[trail.current.next % PRINTS] = {
        x: p.x + Math.cos(a) * side,
        z: p.z - Math.sin(a) * side,
        turn: a,
        born: now,
      };
      trail.current.next++;
      trail.current.travelled = 0;
    }
    for (let i = 0; i < PRINTS; i++) {
      const mark = trail.current.marks[i];
      const size = mark ? clamp(1 - (now - mark.born) / 7, 0, 1) : 0;
      dummy.position.set(mark?.x ?? 0, 0.025, mark?.z ?? 0);
      dummy.rotation.set(-Math.PI / 2, 0, mark?.turn ?? 0);
      dummy.scale.set(size * 0.7, size * 1.25, 1);
      dummy.updateMatrix();
      prints.current.setMatrixAt(i, dummy.matrix);
    }
    prints.current.instanceMatrix.needsUpdate = true;
    positions.set(walker.id, p);
  });

  const thought = walker.acts.at(-1)?.thought;
  return (
    <>
      <instancedMesh
        ref={prints}
        args={[undefined, undefined, PRINTS]}
        frustumCulled={false}
      >
        <circleGeometry args={[0.13, 14]} />
        <meshBasicMaterial
          color={walker.colour}
          transparent
          opacity={0.6}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
      <group ref={root} position={home}>
        <mesh rotation-x={-Math.PI / 2} position-y={0.012}>
          <circleGeometry args={[0.62, 32]} />
          <meshBasicMaterial
            color={walker.colour}
            transparent
            opacity={0.18}
            depthWrite={false}
          />
        </mesh>
        {!calmMotion && <Arrival colour={walker.colour} />}
        <group
          ref={body}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          onPointerOver={() => (document.body.style.cursor = "pointer")}
          onPointerOut={() => (document.body.style.cursor = "")}
        >
          <Figure
            id={walker.id}
            colour={walker.colour}
            mood={mood}
            walking={walking}
            seed={walker.index}
          />
        </group>
        {selected && (
          <mesh rotation-x={-Math.PI / 2} position-y={0.035}>
            <ringGeometry args={[0.8, 0.86, 48]} />
            <meshBasicMaterial color="#503bff" toneMapped={false} />
          </mesh>
        )}
        {showThought && thought && (
          <Html
            position={[0, 2.5, 0]}
            zIndexRange={[selected ? 30 : 20, 10]}
            className={`thought ${mood}`}
          >
            <p>
              <b>{walker.name}</b> {thought}
            </p>
          </Html>
        )}
      </group>
    </>
  );
}
