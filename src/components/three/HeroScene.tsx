"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { Agent } from "@/lib/agents";
import { CssOrb } from "./CssOrb";

// The canvas must never be server-rendered: it touches window/WebGL.
const SceneCanvas = dynamic(() => import("./SceneCanvas"), {
  ssr: false,
  loading: () => <CssOrb />,
});

type HeroSceneProps = {
  agents: Agent[];
  onAgentSelect: (agentId: string) => void;
};

/**
 * Client wrapper for the hero 3D scene. Handles:
 *  - lazy loading the canvas (next/dynamic, ssr: false)
 *  - pausing the render loop while the hero is off screen
 *  - the hover name label driven by pointer events (never by useFrame)
 */
export function HeroScene({ agents, onAgentSelect }: HeroSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [inView, setInView] = useState(true);
  const [hovered, setHovered] = useState<Agent | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Pointer position drives the scene tilt (read inside useFrame via ref,
  // so no React state is set during rendering).
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      pointerRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerRef.current.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    };
    const onLeave = () => {
      pointerRef.current.x = 0;
      pointerRef.current.y = 0;
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={[
        "relative h-[300px] w-full overflow-hidden rounded-[20px] sm:h-[380px] lg:h-[520px]",
        hovered ? "cursor-pointer" : "cursor-default",
      ].join(" ")}
      role="img"
      aria-label="Animated scene of seven AI agent nodes orbiting the MediGrowth core. The same agents are described in text in the AI Agents section below."
    >
      <SceneCanvas
        agents={agents}
        active={inView}
        pointerRef={pointerRef}
        onHover={setHovered}
        onAgentSelect={onAgentSelect}
      />

      {/* Hover label — positioned in DOM space, updated from pointer events */}
      <div
        aria-hidden="true"
        className={[
          "pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2 transition-all duration-200",
          hovered
            ? "translate-y-0 opacity-100"
            : "-translate-y-1 opacity-0",
        ].join(" ")}
      >
        <span className="glass rounded-full px-3 py-1.5 text-xs font-medium text-ink">
          {hovered ? hovered.name : ""}
        </span>
      </div>
    </div>
  );
}
