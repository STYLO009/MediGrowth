"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import type { Agent } from "@/lib/agents";
import { CssOrb } from "./CssOrb";

type PointerRef = RefObject<{ x: number; y: number }>;

type SceneCanvasProps = {
  agents: Agent[];
  active: boolean;
  pointerRef: PointerRef;
  onHover: (agent: Agent | null) => void;
  onAgentSelect: (agentId: string) => void;
};

/** ~10 degrees of tilt, in radians. */
const MAX_TILT = THREE.MathUtils.degToRad(10);
const ORBIT_RADIUS = 2.3;
const PARTICLE_RADIUS = 1.15;

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Deterministic PRNG (mulberry32) so particle placement is reproducible
 * across renders — keeps the render phase pure for the React Compiler rules.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* Scene contents                                                      */
/* ------------------------------------------------------------------ */

function Core({ particleCount, reduced }: { particleCount: number; reduced: boolean }) {
  const particlesRef = useRef<THREE.Points>(null);

  // Positions are generated once, never inside useFrame.
  const positions = useMemo(() => {
    const random = mulberry32(0x5eed + particleCount);
    const array = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      // Uniform-ish point inside a sphere.
      const u = random();
      const v = random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = Math.cbrt(random()) * PARTICLE_RADIUS;
      array[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      array[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      array[i * 3 + 2] = r * Math.cos(phi);
    }
    return array;
  }, [particleCount]);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [positions]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((_, delta) => {
    if (reduced || !particlesRef.current) return;
    particlesRef.current.rotation.y += delta * 0.06;
    particlesRef.current.rotation.x += delta * 0.02;
  });

  return (
    <group>
      {/* Translucent outer sphere */}
      <mesh>
        <sphereGeometry args={[1.3, 48, 48]} />
        <meshStandardMaterial
          color="#7C5CFF"
          transparent
          opacity={0.14}
          roughness={0.15}
          metalness={0}
          depthWrite={false}
        />
      </mesh>
      {/* Softer inner shell for depth */}
      <mesh>
        <sphereGeometry args={[1.18, 32, 32]} />
        <meshBasicMaterial
          color="#38E1FF"
          transparent
          opacity={0.05}
          depthWrite={false}
          side={THREE.BackSide}
        />
      </mesh>
      {/* Internal particles */}
      <points ref={particlesRef} geometry={geometry}>
        <pointsMaterial
          size={0.035}
          color="#C9D2FF"
          transparent
          opacity={0.85}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </group>
  );
}

function Rings({ reduced }: { reduced: boolean }) {
  const ringA = useRef<THREE.Group>(null);
  const ringB = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (reduced) return;
    // Slow precession — the rings are tilted, so this reads as a gentle wobble.
    if (ringA.current) ringA.current.rotation.y += delta * 0.05;
    if (ringB.current) ringB.current.rotation.y -= delta * 0.035;
  });

  return (
    <group>
      <group ref={ringA} rotation={[Math.PI / 3, 0, 0.35]}>
        <mesh>
          <torusGeometry args={[1.9, 0.012, 8, 160]} />
          <meshBasicMaterial color="#38E1FF" transparent opacity={0.5} depthWrite={false} />
        </mesh>
      </group>
      <group ref={ringB} rotation={[Math.PI / 2.4, 0.4, -0.5]}>
        <mesh>
          <torusGeometry args={[2.12, 0.01, 8, 160]} />
          <meshBasicMaterial color="#7C5CFF" transparent opacity={0.45} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

function AgentNodes({
  agents,
  hoveredId,
  reduced,
  onHover,
  onAgentSelect,
}: {
  agents: Agent[];
  hoveredId: string | null;
  reduced: boolean;
  onHover: (agent: Agent | null) => void;
  onAgentSelect: (agentId: string) => void;
}) {
  const orbitRef = useRef<THREE.Group>(null);

  // Node placement + connector line geometry are built once (never in useFrame).
  const nodeLayout = useMemo(() => {
    const step = (Math.PI * 2) / agents.length;
    return agents.map((agent, i) => {
      const angle = i * step;
      const y = Math.sin(i * 1.7) * 0.45;
      return {
        agent,
        position: [
          Math.cos(angle) * ORBIT_RADIUS,
          y,
          Math.sin(angle) * ORBIT_RADIUS,
        ] as [number, number, number],
      };
    });
  }, [agents]);

  const lineGeometry = useMemo(() => {
    const array = new Float32Array(nodeLayout.length * 6);
    nodeLayout.forEach((node, i) => {
      array[i * 6] = 0;
      array[i * 6 + 1] = 0;
      array[i * 6 + 2] = 0;
      array[i * 6 + 3] = node.position[0];
      array[i * 6 + 4] = node.position[1];
      array[i * 6 + 5] = node.position[2];
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(array, 3));
    return geo;
  }, [nodeLayout]);

  useEffect(() => () => lineGeometry.dispose(), [lineGeometry]);

  useFrame((_, delta) => {
    if (reduced || !orbitRef.current) return;
    orbitRef.current.rotation.y += delta * 0.08;
  });

  return (
    <group ref={orbitRef}>
      {/* Faint lines joining each agent node to the core */}
      <lineSegments geometry={lineGeometry}>
        <lineBasicMaterial color="#7C5CFF" transparent opacity={0.22} depthWrite={false} />
      </lineSegments>

      {nodeLayout.map(({ agent, position }) => {
        const hovered = agent.id === hoveredId;
        return (
          <group
            key={agent.id}
            position={position}
            scale={hovered ? 1.45 : 1}
          >
            <mesh>
              <sphereGeometry args={[0.1, 16, 16]} />
              <meshBasicMaterial color={agent.color} />
            </mesh>
            {/* Invisible, forgiving hit area for pointer events */}
            <mesh
              onPointerOver={(event) => {
                event.stopPropagation();
                onHover(agent);
              }}
              onPointerOut={(event) => {
                event.stopPropagation();
                onHover(null);
              }}
              onClick={(event) => {
                event.stopPropagation();
                onAgentSelect(agent.id);
              }}
            >
              <sphereGeometry args={[0.34, 12, 12]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Scene({
  agents,
  pointerRef,
  reduced,
  particleCount,
  hoveredId,
  onHover,
  onAgentSelect,
}: Omit<SceneCanvasProps, "active"> & {
  reduced: boolean;
  particleCount: number;
  hoveredId: string | null;
}) {
  const tiltRef = useRef<THREE.Group>(null);

  // Smoothed pointer tilt: reads a ref, writes to a group, creates nothing.
  useFrame((_, delta) => {
    if (reduced || !tiltRef.current) return;
    const targetX = THREE.MathUtils.clamp(pointerRef.current.y * MAX_TILT, -MAX_TILT, MAX_TILT);
    const targetY = THREE.MathUtils.clamp(pointerRef.current.x * MAX_TILT, -MAX_TILT, MAX_TILT);
    tiltRef.current.rotation.x = THREE.MathUtils.damp(
      tiltRef.current.rotation.x,
      targetX,
      4,
      delta,
    );
    tiltRef.current.rotation.y = THREE.MathUtils.damp(
      tiltRef.current.rotation.y,
      targetY,
      4,
      delta,
    );
  });

  return (
    <>
      <ambientLight intensity={1.1} />
      <directionalLight position={[4, 3, 5]} intensity={1.6} color="#C9D2FF" />
      <directionalLight position={[-5, -2, -3]} intensity={0.6} color="#38E1FF" />

      <group ref={tiltRef}>
        <Core particleCount={particleCount} reduced={reduced} />
        <Rings reduced={reduced} />
        <AgentNodes
          agents={agents}
          hoveredId={hoveredId}
          reduced={reduced}
          onHover={onHover}
          onAgentSelect={onAgentSelect}
        />
      </group>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Canvas wrapper                                                      */
/* ------------------------------------------------------------------ */

export default function SceneCanvas({
  agents,
  active,
  pointerRef,
  onHover,
  onAgentSelect,
}: SceneCanvasProps) {
  const [webgl] = useState(supportsWebGL);
  const [reduced] = useState(prefersReducedMotion);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const particleCount = useMemo(
    () => (typeof window !== "undefined" && window.innerWidth < 768 ? 200 : 600),
    [],
  );

  if (!webgl) {
    return <CssOrb />;
  }

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 7], fov: 45 }}
      frameloop={active ? (reduced ? "demand" : "always") : "never"}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => onHover(null)}
      style={{ width: "100%", height: "100%" }}
    >
      <Scene
        agents={agents}
        pointerRef={pointerRef}
        reduced={reduced}
        particleCount={particleCount}
        hoveredId={hoveredId}
        onHover={(agent) => {
          setHoveredId(agent?.id ?? null);
          onHover(agent);
        }}
        onAgentSelect={onAgentSelect}
      />
    </Canvas>
  );
}
