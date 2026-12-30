"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, Play, RotateCcw } from "lucide-react";
import { GlassButton } from "@/components/GlassButton";
import { GlassPanel } from "@/components/GlassPanel";
import { cx } from "@/lib/utils";

type StepStatus = "pending" | "active" | "done" | "waiting";

const STEPS = [
  {
    name: "Research",
    detail: "Agents scan the market, competitors and audience signals.",
    agent: "Market Research",
  },
  {
    name: "Strategy",
    detail: "A channel plan is drafted with priorities and budget ranges.",
    agent: "Growth Strategy",
  },
  {
    name: "Content",
    detail: "Posts, pages and emails are drafted in your brand voice.",
    agent: "Content Creation",
  },
  {
    name: "Compliance Review",
    detail: "Automated checks flag risky claims and consent gaps.",
    agent: "Compliance Guardian",
  },
  {
    name: "Human Approval",
    detail: "A person reviews the campaign. Nothing proceeds without it.",
    agent: "You",
  },
  {
    name: "Execution",
    detail: "Approved work is scheduled across your chosen channels.",
    agent: "Campaign Management",
  },
  {
    name: "Analytics",
    detail: "Results are collected and explained in plain language.",
    agent: "Analytics",
  },
] as const;

const APPROVAL_INDEX = 4;
const STEP_INTERVAL_MS = 800;

type Phase = "idle" | "running" | "awaiting" | "complete";

/**
 * Interactive simulation of the campaign workflow. It lights each step in
 * turn, always stops at Human Approval, and only continues after the visitor
 * clicks Approve. No real campaigns are created.
 */
export function WorkflowSection() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [activeIndex, setActiveIndex] = useState(-1);
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  };

  // Clean up on unmount only (no state updates here).
  useEffect(() => clearTimers, []);

  const statusOf = (index: number): StepStatus => {
    if (phase === "idle") return "pending";
    if (index < activeIndex) return "done";
    if (index === activeIndex) {
      if (index === APPROVAL_INDEX && phase === "awaiting") return "waiting";
      return phase === "complete" ? "done" : "active";
    }
    return "pending";
  };

  const runDemo = () => {
    clearTimers();
    setPhase("running");
    setActiveIndex(0);
    for (let i = 1; i <= APPROVAL_INDEX; i++) {
      timers.current.push(
        window.setTimeout(() => setActiveIndex(i), i * STEP_INTERVAL_MS),
      );
    }
    timers.current.push(
      window.setTimeout(() => setPhase("awaiting"), APPROVAL_INDEX * STEP_INTERVAL_MS),
    );
  };

  const approve = () => {
    clearTimers();
    setPhase("running");
    setActiveIndex(APPROVAL_INDEX + 1);
    timers.current.push(
      window.setTimeout(() => setActiveIndex(APPROVAL_INDEX + 2), STEP_INTERVAL_MS),
    );
    timers.current.push(
      window.setTimeout(() => setPhase("complete"), STEP_INTERVAL_MS * 2),
    );
  };

  const reset = () => {
    clearTimers();
    setPhase("idle");
    setActiveIndex(-1);
  };

  return (
    <section id="workflow" className="px-6 py-20 md:py-28" aria-labelledby="workflow-heading">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.2em] text-accent">HOW IT WORKS</p>
          <h2
            id="workflow-heading"
            className="mt-4 text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
          >
            One workflow, with you in the loop.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            AI agents do the preparation. You approve before anything is
            published, sent or paid for.
          </p>
        </div>

        <GlassPanel
          accent
          className="mt-12"
          aria-label="Campaign workflow simulation"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-accent">
                Simulation
              </span>
              <p className="text-sm text-muted">
                {phase === "idle" && "Run the demo to watch a campaign move through the workflow."}
                {phase === "running" && "Agents are working — this is a scripted demo."}
                {phase === "awaiting" && "Paused at Human Approval. Your decision is required."}
                {phase === "complete" && "Approved and executed — end of the demo run."}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {phase === "idle" ? (
                <GlassButton onClick={runDemo}>
                  <Play size={15} aria-hidden="true" />
                  Run demo campaign
                </GlassButton>
              ) : phase === "awaiting" ? (
                <>
                  <GlassButton onClick={approve}>
                    <Check size={15} aria-hidden="true" />
                    Approve
                  </GlassButton>
                  <GlassButton variant="secondary" onClick={reset}>
                    Reset
                  </GlassButton>
                </>
              ) : phase === "complete" ? (
                <GlassButton variant="secondary" onClick={reset}>
                  <RotateCcw size={15} aria-hidden="true" />
                  Run again
                </GlassButton>
              ) : (
                <GlassButton variant="secondary" onClick={reset}>
                  Stop
                </GlassButton>
              )}
            </div>
          </div>

          <ol className="mt-8 grid gap-3 md:grid-cols-7 md:gap-2">
            {STEPS.map((step, i) => {
              const status = statusOf(i);
              return (
                <li key={step.name} className="relative">
                  <div
                    aria-current={status === "active" || status === "waiting" ? "step" : undefined}
                    className={cx(
                      "flex h-full flex-col rounded-[14px] border p-3 transition-all duration-300",
                      status === "pending" && "border-glass-border bg-white/[0.03] opacity-60",
                      status === "active" &&
                        "border-accent/60 bg-accent/10 shadow-[0_0_20px_rgba(56,225,255,0.25)]",
                      status === "waiting" &&
                        "border-primary/70 bg-primary-tint shadow-[0_0_24px_rgba(124,92,255,0.35)]",
                      status === "done" && "border-white/20 bg-white/[0.06]",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cx(
                          "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold",
                          status === "done" ? "bg-accent text-bg" : "bg-white/10 text-muted",
                          status === "waiting" && "bg-primary text-ink",
                        )}
                        aria-hidden="true"
                      >
                        {status === "done" ? <Check size={12} /> : i + 1}
                      </span>
                      {status === "waiting" && (
                        <CircleAlert size={14} className="text-primary" aria-hidden="true" />
                      )}
                    </div>
                    <p
                      className={cx(
                        "mt-3 text-[13px] font-semibold leading-tight",
                        status === "pending" ? "text-muted" : "text-ink",
                      )}
                    >
                      {step.name}
                    </p>
                    <p className="mt-1 text-[11px] leading-snug text-muted">{step.detail}</p>
                    <p className="mt-2 text-[10px] uppercase tracking-wider text-accent/80">
                      {step.agent}
                    </p>
                    <span className="sr-only">
                      {status === "done"
                        ? "(completed)"
                        : status === "active"
                          ? "(in progress)"
                          : status === "waiting"
                            ? "(waiting for your approval)"
                            : "(not started)"}
                    </span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-1.5 top-1/2 hidden h-px w-2 bg-white/20 md:block"
                    />
                  )}
                </li>
              );
            })}
          </ol>

          <p className="mt-6 border-t border-glass-border pt-4 text-xs leading-relaxed text-muted">
            This is a simulation with scripted timings. No campaigns are created,
            no messages are sent and no payments are made. In the product, the
            Human Approval step cannot be skipped.
          </p>
        </GlassPanel>
      </div>
    </section>
  );
}
