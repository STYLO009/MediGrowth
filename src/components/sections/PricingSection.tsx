import { Check } from "lucide-react";
import { GlassButton } from "@/components/GlassButton";
import { GlassCard } from "@/components/GlassCard";
import { Reveal } from "@/components/Reveal";
import { cx } from "@/lib/utils";

type Plan = {
  name: string;
  price: string;
  period: string | null;
  blurb: string;
  features: string[];
  highlighted: boolean;
  cta: string;
};

const PLANS: Plan[] = [
  {
    name: "Starter",
    price: "₹999",
    period: "per month",
    blurb: "For a single clinic or practice getting started.",
    features: [
      "1 workspace",
      "2 AI agents",
      "Human approval workflow",
      "Basic analytics",
    ],
    highlighted: false,
    cta: "Get Started",
  },
  {
    name: "Growth",
    price: "₹2,999",
    period: "per month",
    blurb: "For growing clinics and diagnostic centres.",
    features: [
      "3 workspaces",
      "All 7 AI agents",
      "Campaign & lead workflows",
      "Compliance checks",
      "Weekly performance reports",
    ],
    highlighted: true,
    cta: "Get Started",
  },
  {
    name: "Professional",
    price: "₹5,999",
    period: "per month",
    blurb: "For hospitals and multi-location groups.",
    features: [
      "10 workspaces",
      "All 7 AI agents",
      "Advanced analytics",
      "Custom brand voice",
      "Priority support",
    ],
    highlighted: false,
    cta: "Get Started",
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: null,
    blurb: "For large organisations and agencies.",
    features: [
      "Unlimited workspaces",
      "Single sign-on & roles",
      "Dedicated onboarding",
      "Custom data retention",
    ],
    highlighted: false,
    cta: "Talk to Sales",
  },
];

export function PricingSection() {
  return (
    <section id="pricing" className="px-6 py-20 md:py-28" aria-labelledby="pricing-heading">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Reveal className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.2em] text-accent">PRICING</p>
            <h2
              id="pricing-heading"
              className="mt-4 text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
            >
              Simple plans, per month.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted">
              Choose a starting point. Every plan includes human approval as
              standard.
            </p>
          </Reveal>
          <span className="rounded-full border border-glass-border bg-white/[0.05] px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-muted">
            Proposed pricing
          </span>
        </div>

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((plan) => (
            <li key={plan.name} className="h-full">
              <GlassCard
                highlighted={plan.highlighted}
                className={cx(
                  "flex h-full flex-col transition-all duration-300",
                  plan.highlighted
                    ? "shadow-[0_0_40px_rgba(124,92,255,0.25)] lg:-translate-y-2"
                    : "hover:border-white/25",
                )}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-ink">{plan.name}</h3>
                  {plan.highlighted && (
                    <span className="rounded-full bg-primary-deep px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink">
                      Recommended
                    </span>
                  )}
                </div>

                <p className="mt-4 text-3xl font-semibold tracking-tight text-ink">
                  {plan.price}
                </p>
                <p className="text-xs text-muted">{plan.period ?? "Pricing on request"}</p>

                <p className="mt-3 text-sm leading-relaxed text-muted">{plan.blurb}</p>

                <ul className="mt-5 flex-1 space-y-2.5 border-t border-glass-border pt-5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2 text-sm text-ink">
                      <Check size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                      {feature}
                    </li>
                  ))}
                </ul>

                <GlassButton
                  href="/register"
                  variant={plan.highlighted ? "primary" : "secondary"}
                  className="mt-6 w-full"
                >
                  {plan.cta}
                </GlassButton>
              </GlassCard>
            </li>
          ))}
        </ul>

        <p className="mt-6 text-xs leading-relaxed text-muted">
          Prices are proposed and shown in Indian rupees, exclusive of taxes.
          Features may change before launch.
        </p>
      </div>
    </section>
  );
}
