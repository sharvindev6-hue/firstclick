import { useMemo } from "react";
import { BackSide, CanvasTexture, Color, PlaneGeometry, SRGBColorSpace } from "three";

const height = (x: number, z: number) => {
  const away = Math.max(0, Math.hypot(x, z) - 21);
  const hills = Math.sin(x * 0.09 + 1.3) * Math.cos(z * 0.075) + Math.sin(x * 0.041 - z * 0.06) * 1.4 + 1.5;
  return Math.min(away * 0.16, 5) * hills;
};

function contourTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#3a7f76";
  c.fillRect(0, 0, 1024, 1024);
  c.lineWidth = 1.6;
  for (let ring = 1; ring < 22; ring++) {
    c.strokeStyle = ring % 5 === 0 ? "rgba(255,226,178,.24)" : "rgba(255,226,178,.1)";
    c.beginPath();
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2;
      const r = ring * 23 + Math.sin(a * 3 + ring * 0.35) * 9 + Math.cos(a * 5 - ring * 0.22) * 6;
      c.lineTo(512 + Math.cos(a) * r, 512 + Math.sin(a) * r);
    }
    c.closePath();
    c.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function skyTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 512;
  const c = canvas.getContext("2d")!;
  const fade = c.createLinearGradient(0, 0, 0, 512);
  fade.addColorStop(0, "#143b47");
  fade.addColorStop(0.3, "#2a6470");
  fade.addColorStop(0.41, "#a88f7f");
  fade.addColorStop(0.47, "#f0ab7d");
  fade.addColorStop(0.5, "#ffc890");
  fade.addColorStop(0.55, "#e8a27c");
  c.fillStyle = fade;
  c.fillRect(0, 0, 4, 512);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function Sky() {
  const texture = useMemo(skyTexture, []);
  return (
    <group>
      <mesh>
        <sphereGeometry args={[110, 32, 32]} />
        <meshBasicMaterial map={texture} side={BackSide} fog={false} toneMapped={false} />
      </mesh>
      <mesh position={[-26, 13, -95]}>
        <circleGeometry args={[6.5, 48]} />
        <meshBasicMaterial color="#ffe9bd" fog={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function Ground() {
  const texture = useMemo(contourTexture, []);
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(130, 130, 110, 110).rotateX(-Math.PI / 2);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) - 0.03);
    g.computeVertexNormals();
    return g;
  }, []);
  const stones = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => {
        const a = i * 2.399;
        const r = 19 + ((i * 37) % 23);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const size = 0.2 + ((i * 13) % 10) / 14;
        return { x, z, y: height(x, z) + size * 0.2, size, tint: new Color("#3b7a70").lerp(new Color("#e39a62"), ((i * 7) % 10) / 22) };
      }),
    [],
  );
  return (
    <group>
      <mesh geometry={geometry}>
        <meshStandardMaterial color="#3a7a70" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[21, 96]} />
        <meshStandardMaterial map={texture} roughness={0.95} />
      </mesh>
      {stones.map((s, i) => (
        <mesh key={i} position={[s.x, s.y, s.z]} rotation={[i, i * 2, 0]} scale={[s.size, s.size * 0.7, s.size]}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={s.tint} roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  );
}
