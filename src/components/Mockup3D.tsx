"use client";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, OrbitControls, RoundedBox } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import type { Mockup } from "@/lib/types";

function useTexture(url: string) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let off = false;
    new THREE.TextureLoader().load(url, (t) => {
      if (off) return;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      setTex(t);
    });
    return () => { off = true; };
  }, [url]);
  return tex;
}

function pillow(w: number, h: number, bulge: number, ex = 0.5, ey = 0.35) {
  const g = new THREE.PlaneGeometry(w, h, 48, 72);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2);
    p.setZ(i, bulge * Math.pow(Math.max(0, 1 - x * x), ex) * Math.pow(Math.max(0, 1 - y * y), ey));
  }
  g.computeVertexNormals();
  return g;
}

function bodyColour(material?: string | null) {
  const m = (material || "").toLowerCase();
  if (m.includes("gold")) return { color: "#c9a24a", metalness: 0.75, roughness: 0.3 };
  if (m.includes("silver") || m.includes("foil") || m.includes("metal")) return { color: "#c7cbd2", metalness: 0.85, roughness: 0.25 };
  if (m.includes("black")) return { color: "#1b1b1b", metalness: 0.1, roughness: 0.8 };
  if (m.includes("white")) return { color: "#f1eee7", metalness: 0, roughness: 0.85 };
  if (m.includes("kraft")) return { color: "#b98b5e", metalness: 0, roughness: 0.95 };
  return { color: "#eef2f7", metalness: 0, roughness: 0.5 };
}

const plastic = { color: "#ffffff", transparent: true, opacity: 0.16, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide } as const;

function Bag({ tex, aspect }: { tex: THREE.Texture; aspect: number }) {
  const h = 1.9, w = h * aspect, d = w * 0.42;
  const front = useMemo(() => pillow(w, h, d * 0.35), [w, h, d]);
  return (
    <group position={[0, 0.05, 0]}>
      {/* loaf inside the clear bag */}
      <RoundedBox args={[w * 0.9, h * 0.62, d * 0.92]} radius={Math.min(w, d) * 0.22} smoothness={5} position={[0, -h * 0.17, 0]}>
        <meshStandardMaterial color="#d49a55" roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[w * 0.92, h * 0.08, d * 0.94]} radius={0.04} smoothness={4} position={[0, h * 0.14, 0]}>
        <meshStandardMaterial color="#8a4f22" roughness={0.9} />
      </RoundedBox>
      <mesh geometry={front} position={[0, 0, d / 2]}>
        <meshStandardMaterial map={tex} transparent alphaTest={0.02} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={front} position={[0, 0, -d / 2]} rotation={[0, Math.PI, 0]}>
        <meshStandardMaterial map={tex} transparent alphaTest={0.02} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh><boxGeometry args={[w * 1.01, h, d * 1.05]} /><meshPhysicalMaterial {...plastic} /></mesh>
      {/* gathered top + twist tie */}
      <mesh position={[0, h / 2 + 0.1, 0]}><coneGeometry args={[w * 0.35, 0.22, 24, 1, true]} /><meshPhysicalMaterial {...plastic} opacity={0.3} /></mesh>
      <mesh position={[0, h / 2 + 0.26, 0]}><cylinderGeometry args={[0.05, 0.11, 0.18, 20, 1, true]} /><meshPhysicalMaterial {...plastic} opacity={0.35} /></mesh>
      <mesh position={[0, h / 2 + 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.06, 0.012, 8, 24]} /><meshStandardMaterial color="#f5b700" /></mesh>
    </group>
  );
}

function Pouch({ tex, aspect, material }: { tex: THREE.Texture; aspect: number; material?: string | null }) {
  const h = 1.8, w = h * aspect, d = w * 0.32;
  const front = useMemo(() => pillow(w, h, d * 0.42, 0.6, 0.5), [w, h, d]);
  const body = bodyColour(material);
  return (
    <group position={[0, 0.02, 0]}>
      <mesh><boxGeometry args={[w * 0.97, h * 0.97, d * 0.9]} /><meshStandardMaterial {...body} /></mesh>
      <mesh position={[0, -h * 0.12, 0]}><boxGeometry args={[w * 0.8, h * 0.5, d * 0.8]} /><meshStandardMaterial color="#6b3f1d" roughness={1} /></mesh>
      <mesh geometry={front} position={[0, 0, d / 2]}>
        <meshStandardMaterial map={tex} transparent alphaTest={0.02} roughness={body.roughness} metalness={body.metalness * 0.4} />
      </mesh>
      <mesh geometry={front} position={[0, 0, -d / 2]} rotation={[0, Math.PI, 0]}>
        <meshStandardMaterial {...body} />
      </mesh>
      {/* top seal + zip */}
      <mesh position={[0, h / 2 - 0.02, 0]}><boxGeometry args={[w, 0.09, d * 0.25]} /><meshStandardMaterial {...body} /></mesh>
      <mesh position={[0, h / 2 - 0.16, d / 2 + d * 0.42 * 0.25]}><boxGeometry args={[w * 0.92, 0.012, 0.01]} /><meshStandardMaterial color="#000000" transparent opacity={0.35} /></mesh>
    </group>
  );
}

function Jar({ tex, aspect }: { tex: THREE.Texture; aspect: number }) {
  const labelArc = Math.PI * 1.15;
  const r = 0.52, labelH = Math.min(0.9, (r * labelArc) / aspect);
  const jarH = labelH * 1.4 + 0.22;
  return (
    <group position={[0, -0.12, 0]}>
      <mesh><cylinderGeometry args={[r, r, jarH, 64]} /><meshPhysicalMaterial color="#e3a536" roughness={0.1} transmission={0.4} thickness={0.5} transparent opacity={0.92} clearcoat={1} /></mesh>
      <mesh position={[0, -0.05, 0]}>
        <cylinderGeometry args={[r * 1.006, r * 1.006, labelH, 96, 1, true, -labelArc / 2, labelArc]} />
        <meshStandardMaterial map={tex} transparent alphaTest={0.02} roughness={0.5} side={THREE.FrontSide} />
      </mesh>
      <mesh position={[0, jarH / 2 + 0.11, 0]}><cylinderGeometry args={[r * 0.92, r * 0.92, 0.22, 64]} /><meshStandardMaterial color="#1440c8" metalness={0.5} roughness={0.35} /></mesh>
    </group>
  );
}

function Roll({ tex, aspect }: { tex: THREE.Texture; aspect: number }) {
  const L = 1.6, R = 0.55, sheet = L / aspect;
  // Around the roll the design repeats; across the roll it runs edge to edge.
  const rollTex = useMemo(() => {
    const t = tex.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; t.repeat.set(1, 3);
    t.needsUpdate = true;
    return t;
  }, [tex]);
  return (
    <group rotation={[0, -0.5, 0]} position={[0, 0.3, 0]}>
      <mesh rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[R, R, L, 96, 1, false]} />
        <meshStandardMaterial map={rollTex} roughness={0.35} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.13, 0.13, L * 1.12, 32]} /><meshStandardMaterial color="#8a8f99" metalness={0.6} roughness={0.4} /></mesh>
      <mesh position={[0, -sheet / 2, R * 1.002]}>
        <planeGeometry args={[L * 0.995, sheet]} />
        <meshStandardMaterial map={tex} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Box({ tex, aspect }: { tex: THREE.Texture; aspect: number }) {
  const h = 1.5, w = h * aspect;
  return <mesh><boxGeometry args={[w, h, w * 0.6]} /><meshStandardMaterial map={tex} roughness={0.6} /></mesh>;
}

function Scene({ url, mockup, aspect, material }: { url: string; mockup: Mockup; aspect: number; material?: string | null }) {
  const tex = useTexture(url);
  if (!tex) return null;
  const floor = mockup === "roll" ? -1.05 : mockup === "label" ? -0.94 : -1.02;
  return (
    <>
      {mockup === "bag" && <Bag tex={tex} aspect={aspect} />}
      {mockup === "pouch" && <Pouch tex={tex} aspect={aspect} material={material} />}
      {(mockup === "label" || mockup === "cup") && <Jar tex={tex} aspect={aspect} />}
      {mockup === "roll" && <Roll tex={tex} aspect={aspect} />}
      {mockup === "box" && <Box tex={tex} aspect={aspect} />}
      <ContactShadows position={[0, floor, 0]} opacity={0.35} scale={5} blur={2.6} far={2} />
    </>
  );
}

export default function Mockup3D({ url, mockup, aspect, material, autoRotate = true, className = "" }: { url: string; mockup: Mockup; aspect: number; material?: string | null; autoRotate?: boolean; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <Canvas dpr={[1, 2]} camera={{ position: [0, 0.25, mockup === "roll" ? 4.2 : 3.9], fov: 36 }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <color attach="background" args={["#f3f6fb"]} />
        <ambientLight intensity={0.75} />
        <hemisphereLight args={["#ffffff", "#c9d3e6", 0.6]} />
        <directionalLight position={[3, 4, 5]} intensity={1.5} />
        <directionalLight position={[-4, 2, -3]} intensity={0.55} />
        <Suspense fallback={null}>
          <Scene url={url} mockup={mockup} aspect={aspect} material={material} />
        </Suspense>
        <OrbitControls enablePan={false} minDistance={2.4} maxDistance={6} autoRotate={autoRotate} autoRotateSpeed={1.4} minPolarAngle={Math.PI / 3.2} maxPolarAngle={Math.PI / 1.8} enableDamping />
      </Canvas>
      <div className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-xs font-medium text-ink-3">Drag to turn · pinch to zoom</div>
    </div>
  );
}
