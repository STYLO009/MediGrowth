"use client";

import { useCallback, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Hero } from "@/components/sections/Hero";
import { AgentsSection } from "@/components/sections/AgentsSection";
import { WorkflowSection } from "@/components/sections/WorkflowSection";
import { SolutionsSection } from "@/components/sections/SolutionsSection";
import { DashboardSection } from "@/components/sections/DashboardSection";
import { ResponsibilitySection } from "@/components/sections/ResponsibilitySection";
import { PricingSection } from "@/components/sections/PricingSection";
import { FinalCta } from "@/components/sections/FinalCta";
import { Footer } from "@/components/sections/Footer";
import { AGENTS } from "@/lib/agents";
import { scrollBehavior } from "@/lib/utils";

/**
 * Client shell for the landing page. Owns the selected agent so the hero 3D
 * scene and the AI Agents section stay in sync.
 */
export function Landing() {
  // Deterministic initial state — identical on server and client, so no
  // hydration mismatch.
  const [selectedAgent, setSelectedAgent] = useState<string>(AGENTS[0].id);

  const handleAgentSelect = useCallback((agentId: string) => {
    if (!AGENTS.some((agent) => agent.id === agentId)) return;

    // Selection first, so the detail panel is open when the user arrives.
    setSelectedAgent(agentId);

    const section = document.getElementById("ai-agents");
    section?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });

    // Move focus to the section heading for keyboard and screen-reader users.
    const heading = document.getElementById("agents-heading");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }, []);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-primary-deep focus:px-4 focus:py-2 focus:text-sm focus:text-ink"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="flex-1">
        <Hero onAgentSelect={handleAgentSelect} />
        <AgentsSection selectedId={selectedAgent} onSelect={setSelectedAgent} />
        <WorkflowSection />
        <SolutionsSection />
        <DashboardSection />
        <ResponsibilitySection />
        <PricingSection />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
