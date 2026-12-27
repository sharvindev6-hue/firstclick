import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { AdditiveBlending, CanvasTexture, DoubleSide, MathUtils, SRGBColorSpace, TextureLoader, type Group, type Mesh, type MeshBasicMaterial, type Texture } from "three";
import { pagePlace, SCREEN } from "./layout";
import type { PageState } from "@/run/timeline";

const { damp } = MathUtils;
const loader = new TextureLoader();

function useShot(url: string) {
  const [texture, setTexture] = useState<Texture>();
  useEffect(() => {
    let current = true;
    loader.load(url, (loaded) => {
      if (!current) return loaded.dispose();
      loaded.colorSpace = SRGBColorSpace;
      loaded.anisotropy = 8;
      setTexture((old) => {
        old?.dispose();
        return loaded;
      });
    });
    return () => {
      current = false;
    };
  }, [url]);
  return texture;
}

let glow: CanvasTexture | undefined;
function glowTexture() {
  if (glow) return glow;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!;
  const fade = c.createRadialGradient(64, 40, 0, 64, 40, 64);
  fade.addColorStop(0, "rgba(255,236,200,.75)");
  fade.addColorStop(1, "rgba(255,236,200,0)");
  c.fillStyle = fade;
  c.fillRect(0, 0, 128, 128);
  return (glow = new CanvasTexture(canvas));
}

export interface Click {
  key: string;
  x: number;
  y: number;
  colour: string;
  failed: boolean;
}

function ClickMark({ click }: { click: Click }) {
  const ring = useRef<Mesh>(null);
  const age = useRef(0);
  useFrame((_, delta) => {
    age.current += delta;
    if (!ring.current) return;
    const p = Math.min(1, age.current / 0.9);
    ring.current.scale.setScalar(0.3 + p * 1.5);
    (ring.current.material as MeshBasicMaterial).opacity = 1 - p;
  });
  const colour = click.failed ? "#e5442f" : click.colour;
  return (
    <group position={[(click.x - 0.5) * SCREEN.width, (0.5 - click.y) * SCREEN.height, 0.09]}>
      <mesh>
        <circleGeometry args={[0.1, 24]} />
        <meshBasicMaterial color={colour} toneMapped={false} />
      </mesh>
      <mesh ref={ring} position-z={0.01}>
        <ringGeometry args={[0.2, 0.26, 32]} />
        <meshBasicMaterial color={colour} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

export function PageScreen({ page, label, index, total, shotUrl, clicks, trouble }: {
  page: PageState;
  label: string;
  index: number;
  total: number;
  shotUrl: string;
  clicks: Click[];
  trouble: number;
}) {
  const root = useRef<Group>(null);
  const rise = useRef<Group>(null);
  const texture = useShot(shotUrl);
  const place = pagePlace(index, total);
  const first = useMemo(() => pagePlace(index, total), []);

  useFrame((_, delta) => {
    if (!root.current || !rise.current) return;
    root.current.position.x = damp(root.current.position.x, place.position[0], 4, delta);
    root.current.position.z = damp(root.current.position.z, place.position[2], 4, delta);
    root.current.rotation.y = damp(root.current.rotation.y, place.turn, 4, delta);
    root.current.scale.setScalar(damp(root.current.scale.x, place.scale, 4, delta));
    rise.current.position.y = damp(rise.current.position.y, SCREEN.lift + SCREEN.height / 2, 3.2, delta);
  });

  return (
    <group ref={root} position={first.position} rotation-y={first.turn} scale={first.scale}>
      <group ref={rise} position-y={-SCREEN.height}>
        <mesh castShadow>
          <boxGeometry args={[SCREEN.width + 0.24, SCREEN.height + 0.24, 0.13]} />
          <meshStandardMaterial color={trouble ? "#e5674a" : "#f4ead6"} roughness={0.6} />
        </mesh>
        <mesh position-z={0.075}>
          <planeGeometry args={[SCREEN.width, SCREEN.height]} />
          <meshBasicMaterial key={texture?.uuid} map={texture ?? null} color={texture ? "#ffffff" : "#d9d5c6"} toneMapped={false} />
        </mesh>
        {[-1.7, 1.7].map((x) => (
          <mesh key={x} position={[x, -SCREEN.height / 2 - 0.6, -0.02]} castShadow>
            <cylinderGeometry args={[0.07, 0.09, 1.2, 12]} />
            <meshStandardMaterial color="#c9a27a" roughness={0.8} />
          </mesh>
        ))}
        {clicks.map((click) => (
          <ClickMark key={click.key} click={click} />
        ))}
        <Html center position={[0, SCREEN.height / 2 + 0.55, 0]} zIndexRange={[5, 0]} className="page-label">
          <span title={page.path}>{label}</span>
          {trouble > 0 && <b>{trouble} stuck here</b>}
        </Html>
      </group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 2.2]}>
        <planeGeometry args={[7.6, 6.4]} />
        <meshBasicMaterial map={glowTexture()} transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} opacity={0.4} />
      </mesh>
    </group>
  );
}
