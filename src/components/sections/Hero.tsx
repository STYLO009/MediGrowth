import { GlassButton } from "@/components/GlassButton";
import { Reveal } from "@/components/Reveal";
import { HeroScene } from "@/components/three/HeroScene";
import { AGENTS } from "@/lib/agents";

type HeroProps = {
  onAgentSelect: (agentId: string) => void;
};

export function Hero({ onAgentSelect }: HeroProps) {
  return (
    <section
      className="relative overflow-hidden px-6 pb-16 pt-14 md:pt-20"
      aria-labelledby="hero-heading"
    >
      {/* Ambient background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] max-w-[120vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.22),transparent)] blur-2xl"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-8">
        <div className="max-w-xl">
          <Reveal>
            <p className="text-xs font-medium tracking-[0.2em] text-accent">
              THE FUTURE OF HEALTHCARE GROWTH
            </p>
          </Reveal>
          <Reveal delay={0.08}>
            <h1
              id="hero-heading"
              className="mt-5 text-4xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-5xl md:text-6xl"
            >
              Grow Smarter.{" "}
              <span className="text-gradient">Care Better.</span>
            </h1>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mt-5 text-lg leading-relaxed text-muted">
              The intelligent growth engine for modern healthcare businesses.
            </p>
          </Reveal>

          <Reveal delay={0.24}>
            <div className="mt-8 flex flex-wrap gap-3">
              <GlassButton href="#platform">Explore Platform</GlassButton>
              <GlassButton href="#ai-agents" variant="secondary">
                Meet the Agents
              </GlassButton>
            </div>
          </Reveal>

          <Reveal delay={0.32}>
            <p className="mt-6 flex items-center gap-2 text-sm text-muted">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
              />
              A person approves every publish, send or payment.
            </p>
          </Reveal>
        </div>

        <div className="relative mx-auto w-full max-w-[560px] lg:max-w-none">
          <HeroScene agents={AGENTS} onAgentSelect={onAgentSelect} />
        </div>
      </div>
    </section>
  );
}
