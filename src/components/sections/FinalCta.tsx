import { GlassButton } from "@/components/GlassButton";
import { GlassPanel } from "@/components/GlassPanel";
import { ArrowRight } from "lucide-react";

export function FinalCta() {
  return (
    <section id="get-started" className="px-6 pb-20 pt-4 md:pb-28" aria-labelledby="cta-heading">
      <div className="mx-auto max-w-6xl">
        <GlassPanel accent className="overflow-hidden text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[480px] max-w-full -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.3),transparent)] blur-2xl"
          />
          <div className="relative">
            <h2
              id="cta-heading"
              className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
            >
              Ready to grow your healthcare business?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted">
              Set up your workspace, invite your team and put every campaign
              through human approval.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <GlassButton href="/register">
                Get Started
                <ArrowRight size={15} aria-hidden="true" />
              </GlassButton>
              <GlassButton href="/login" variant="secondary">
                Login
              </GlassButton>
            </div>
          </div>
        </GlassPanel>
      </div>
    </section>
  );
}
