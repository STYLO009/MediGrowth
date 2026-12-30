"use client";

import { motion, useReducedMotion } from "framer-motion";import {
  BarChart3,
  Compass,
  Megaphone,
  PenLine,
  Search,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { GlassPanel } from "@/components/GlassPanel";
import { AGENTS, SUPERVISOR } from "@/lib/agents";
import { cx } from "@/lib/utils";

const AGENT_ICONS: Record<string, LucideIcon> = {
  "market-research": Search,
  "growth-strategy": Compass,
  "content-creation": PenLine,
  "campaign-management": Megaphone,
  "lead-management": Users,
  analytics: BarChart3,
  "compliance-guardian": ShieldCheck,
};

type AgentsSectionProps = {
  selectedId: string;
  onSelect: (agentId: string) => void;
};

/**
 * Supervisor node linked to the 7 agents. Selecting an agent (click or
 * Enter/Space on the button) highlights its link and opens the detail panel.
 */
export function AgentsSection({ selectedId, onSelect }: AgentsSectionProps) {
  const reduce = useReducedMotion();

  const selected = AGENTS.find((a) => a.id === selectedId) ?? AGENTS[0];
  const SelectedIcon = AGENT_ICONS[selected.id] ?? Zap;

  return (
    <section
      id="ai-agents"
      className="px-6 py-20 md:py-28"
      aria-labelledby="agents-heading"
    >
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.2em] text-accent">
            AI AGENTS
          </p>
          <h2
            id="agents-heading"
            className="mt-4 text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
          >
            Seven specialists. One supervisor.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            Each agent owns one job. The supervisor keeps them in order and
            routes everything to you for approval. Select an agent to see what
            it does.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-10">
          {/* --- Diagram (desktop) --- */}
          <div
            className="relative hidden aspect-[4/3] lg:block"
            role="group"
            aria-label="Agent network diagram"
          >
            {/* Links from supervisor to each agent.
                viewBox 0 0 100 100 + preserveAspectRatio="none" maps1
                viewBox unit to 1% of the box, so these coordinates match
                the CSS left/top percentages used by the nodes exactly. */}
            <svg
              aria-hidden="true"
              className="absolute inset-0 h-full w-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              {AGENTS.map((agent, i) => {
                const active = agent.id === selected.id;
                const angle = (i / AGENTS.length) * Math.PI * 2 - Math.PI / 2;
                const x = 50 + Math.cos(angle) * 38;
                const y = 50 + Math.sin(angle) * 42;
                return (
                  <line
                    key={agent.id}
                    x1="50"
                    y1="50"
                    x2={x}
                    y2={y}
                    stroke={active ? "#38E1FF" : "rgba(244,246,255,0.18)"}
                    strokeWidth={active ? 0.45 : 0.25}
                    vectorEffect="non-scaling-stroke"
                    className="transition-all duration-300"
                  />
                );
              })}
            </svg>

            {/* Supervisor node */}
            <div className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
              <div className="glass flex h-28 w-28 flex-col items-center justify-center rounded-full border-primary/50 text-center shadow-[0_0_40px_rgba(124,92,255,0.35)]">
                <Zap size={20} className="text-primary" aria-hidden="true" />
                <span className="mt-1 text-xs font-semibold text-ink">
                  Supervisor
                </span>
              </div>
            </div>

            {/* Agent nodes */}
            {AGENTS.map((agent, i) => {
              const angle = (i / AGENTS.length) * Math.PI * 2 - Math.PI / 2;
              const left = 50 + Math.cos(angle) * 38;
              const top = 50 + Math.sin(angle) * 42;
              const Icon = AGENT_ICONS[agent.id] ?? Zap;
              const active = agent.id === selected.id;
              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => onSelect(agent.id)}
                  aria-pressed={active}
                  style={{ left: `${left}%`, top: `${top}%` }}
                  className={cx(
                    "absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full p-[2px] transition-all duration-300",
                    active
                      ? "bg-gradient-to-br from-accent to-primary shadow-[0_0_24px_rgba(56,225,255,0.45)]"
                      : "bg-transparent hover:bg-white/20",
                  )}
                >
                  <span
                    className={cx(
                      "glass flex h-[74px] w-[74px] flex-col items-center justify-center gap-1 rounded-full text-center transition-colors",
                      active && "bg-bg/90",
                    )}
                  >
                    <Icon
                      size={16}
                      className={active ? "text-accent" : "text-muted"}
                      aria-hidden="true"
                    />
                    <span
                      className={cx(
                        "px-1 text-[10px] font-medium leading-tight",
                        active ? "text-ink" : "text-muted",
                      )}
                    >
                      {agent.short}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* --- Agent buttons (mobile / tablet) --- */}
          <div
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:hidden"
            role="group"
            aria-label="AI agents"
          >
            {AGENTS.map((agent) => {
              const Icon = AGENT_ICONS[agent.id] ?? Zap;
              const active = agent.id === selected.id;
              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => onSelect(agent.id)}
                  aria-pressed={active}
                  className={cx(
                    "glass flex flex-col items-center gap-2 rounded-[20px] px-3 py-4 text-center transition-all duration-300",
                    active
                      ? "border-accent/70 shadow-[0_0_24px_rgba(56,225,255,0.3)]"
                      : "hover:border-white/25",
                  )}
                >
                  <Icon
                    size={18}
                    className={active ? "text-accent" : "text-muted"}
                    aria-hidden="true"
                  />
                  <span
                    className={cx(
                      "text-xs font-medium leading-tight",
                      active ? "text-ink" : "text-muted",
                    )}
                  >
                    {agent.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* --- Detail panel --- */}
          <GlassPanel
            accent
            aria-label={`Details for ${selected.name}`}
            className="self-start lg:sticky lg:top-28"
          >
            <motion.div
              key={selected.id}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            >
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-tint">
                  <SelectedIcon size={20} className="text-accent" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs uppercase tracking-widest text-muted">
                    AI Agent
                  </p>
                  <h3 className="text-lg font-semibold text-ink">
                    {selected.name}
                  </h3>
                </div>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-muted">
                {selected.role}
              </p>

              <p className="mt-6 text-xs font-semibold uppercase tracking-widest text-accent">
                Capabilities
              </p>
              <ul className="mt-3 space-y-3">
                {selected.capabilities.map((capability) => (
                  <li
                    key={capability}
                    className="flex gap-3 rounded-xl bg-white/[0.04] px-4 py-3 text-sm text-ink"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                    />
                    {capability}
                  </li>
                ))}
              </ul>

              <p className="mt-6 border-t border-glass-border pt-4 text-xs leading-relaxed text-muted">
                Supervised by the {SUPERVISOR.name.toLowerCase()} —{" "}
                {SUPERVISOR.description}
              </p>
            </motion.div>
          </GlassPanel>
        </div>
      </div>
    </section>
  );
}
