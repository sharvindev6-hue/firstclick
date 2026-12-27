import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Color, MathUtils, type Group, type Mesh } from "three";

export type Mood = "calm" | "stuck" | "happy" | "wrong" | "left";

const { damp, lerp } = MathUtils;

function Extras({ id }: { id: string }) {
  switch (id) {
    case "maya":
      return (
        <group>
          <mesh position={[0, 0.72, 0]} rotation-x={Math.PI / 2} castShadow>
            <torusGeometry args={[0.3, 0.075, 10, 24]} />
            <meshStandardMaterial color="#f6ead2" roughness={0.9} />
          </mesh>
          <mesh position={[0.16, 0.6, 0.29]} rotation-z={0.2} castShadow>
            <boxGeometry args={[0.12, 0.28, 0.05]} />
            <meshStandardMaterial color="#f6ead2" roughness={0.9} />
          </mesh>
        </group>
      );
    case "walt":
      return (
        <group position={[0, 1.27, 0]} rotation-x={-0.08}>
          <mesh castShadow>
            <cylinderGeometry args={[0.46, 0.46, 0.04, 28]} />
            <meshStandardMaterial color="#7a4a2b" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.27, 0.22, 24]} />
            <meshStandardMaterial color="#7a4a2b" roughness={0.9} />
          </mesh>
        </group>
      );
    case "ines":
      return (
        <group position={[0, 1.02, 0.31]}>
          {[-0.12, 0.12].map((x) => (
            <mesh key={x} position={[x, 0, 0.03]}>
              <torusGeometry args={[0.095, 0.018, 8, 24]} />
              <meshStandardMaterial color="#1b2b2b" />
            </mesh>
          ))}
        </group>
      );
    case "tomas":
      return (
        <mesh position={[0, 1.18, -0.06]} rotation-x={-0.35} castShadow>
          <sphereGeometry
            args={[0.42, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]}
          />
          <meshStandardMaterial color="#2753ef" roughness={0.9} side={2} />
        </mesh>
      );
    case "bea":
      return (
        <group position={[0, 1.05, 0]}>
          <mesh>
            <torusGeometry args={[0.37, 0.035, 8, 24, Math.PI]} />
            <meshStandardMaterial color="#fff4e4" />
          </mesh>
          {[-0.37, 0.37].map((x) => (
            <mesh
              key={x}
              position={[x, -0.02, 0]}
              rotation-z={Math.PI / 2}
              castShadow
            >
              <cylinderGeometry args={[0.11, 0.11, 0.09, 18]} />
              <meshStandardMaterial color="#fff4e4" />
            </mesh>
          ))}
        </group>
      );
    default:
      return (
        <group position={[0, 1.16, 0]}>
          <mesh castShadow>
            <sphereGeometry
              args={[0.355, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.1]}
            />
            <meshStandardMaterial color="#d5573b" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.03, 0.34]} rotation-x={0.12} castShadow>
            <boxGeometry args={[0.42, 0.035, 0.28]} />
            <meshStandardMaterial color="#d5573b" roughness={0.8} />
          </mesh>
        </group>
      );
  }
}

export function Figure({
  id,
  colour,
  mood,
  walking,
  seed,
}: {
  id: string;
  colour: string;
  mood: Mood;
  walking: React.RefObject<number>;
  seed: number;
}) {
  const body = useRef<Group>(null);
  const legs = useRef<(Mesh | null)[]>([]);
  const arms = useRef<(Group | null)[]>([]);
  const eyes = useRef<Group>(null);
  const shade = useMemo(() => {
    const c = new Color(colour);
    return mood === "left" ? c.lerp(new Color("#5d6f70"), 0.7) : c;
  }, [colour, mood]);
  const dark = useMemo(() => shade.clone().multiplyScalar(0.62), [shade]);

  useFrame(({ clock }, delta) => {
    if (!body.current || !eyes.current) return;
    const t = clock.elapsedTime + seed * 1.7;
    const stride = walking.current;
    const swing = Math.sin(t * 11) * stride;
    const hop =
      mood === "happy" ? Math.abs(Math.sin(t * 4.2)) * 0.34 * (1 - stride) : 0;
    const sit = mood === "left" ? -0.24 * (1 - stride) : 0;
    body.current.position.y = damp(
      body.current.position.y,
      Math.abs(swing) * 0.07 + hop + sit + Math.sin(t * 2) * 0.012,
      14,
      delta,
    );
    body.current.rotation.z = damp(
      body.current.rotation.z,
      swing * 0.07 + (mood === "stuck" ? 0.16 : 0),
      8,
      delta,
    );
    body.current.rotation.x = damp(
      body.current.rotation.x,
      stride * 0.1 + (mood === "left" ? 0.3 : 0),
      6,
      delta,
    );
    legs.current.forEach((leg, i) => {
      if (!leg) return;
      const side = i ? -1 : 1;
      leg.rotation.x = damp(
        leg.rotation.x,
        mood === "left" && stride < 0.2 ? -1.35 : swing * side * 0.85,
        16,
        delta,
      );
    });
    arms.current.forEach((arm, i) => {
      if (!arm) return;
      const side = i ? 1 : -1;
      const scratch =
        mood === "stuck" && i === 1 ? 2.55 + Math.sin(t * 9) * 0.14 : 0;
      const raise = mood === "happy" ? 2.6 : scratch;
      arm.rotation.z = damp(
        arm.rotation.z,
        side * lerp(raise || 0.24, 0.2, stride),
        9,
        delta,
      );
      arm.rotation.x = damp(arm.rotation.x, -swing * side * 0.8, 12, delta);
    });
    eyes.current.scale.y =
      Math.sin(t * 1.3) > 0.985 ? 0.12 : mood === "left" ? 0.45 : 1;
  });

  return (
    <group>
      {[-0.14, 0.14].map((x, i) => (
        <mesh
          key={x}
          ref={(m) => {
            legs.current[i] = m;
          }}
          position={[x, 0.3, 0]}
          castShadow
        >
          <capsuleGeometry args={[0.095, 0.3, 6, 12]} />
          <meshStandardMaterial color={dark} roughness={0.85} />
        </mesh>
      ))}
      <group ref={body}>
        <mesh position={[0, 0.82, 0]} castShadow>
          <capsuleGeometry args={[0.35, 0.44, 12, 28]} />
          <meshStandardMaterial color={shade} roughness={0.7} />
        </mesh>
        {[-0.36, 0.36].map((x, i) => (
          <group
            key={x}
            ref={(g) => {
              arms.current[i] = g;
            }}
            position={[x, 0.84, 0]}
          >
            <mesh position={[0, -0.17, 0]} castShadow>
              <capsuleGeometry args={[0.07, 0.24, 6, 12]} />
              <meshStandardMaterial color={shade} roughness={0.75} />
            </mesh>
          </group>
        ))}
        <group ref={eyes} position={[0, 1.02, 0.32]}>
          {[-0.12, 0.12].map((x) => (
            <mesh key={x} position={[x, 0, 0]} scale={[1, 1.35, 0.6]}>
              <sphereGeometry args={[0.052, 12, 12]} />
              <meshStandardMaterial color="#14201f" roughness={0.25} />
            </mesh>
          ))}
        </group>
        <mesh position={[0, 0.925, 0.35]} rotation-z={Math.PI}>
          <torusGeometry args={[0.051, 0.012, 8, 20, Math.PI]} />
          <meshBasicMaterial color="#201828" />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh
              position={[side * 0.198, 0.927, 0.29]}
              scale={[1.45, 0.8, 0.6]}
            >
              <sphereGeometry args={[0.04, 12, 8]} />
              <meshBasicMaterial color="#ff9e9e" />
            </mesh>
            <mesh position={[side * 0.12 - 0.011, 1.044, 0.349]}>
              <sphereGeometry args={[0.015, 8, 8]} />
              <meshBasicMaterial color="white" />
            </mesh>
          </group>
        ))}
        <Extras id={id} />
      </group>
    </group>
  );
}
