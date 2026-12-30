import { GlassCard } from "@/components/GlassCard";
import { Reveal } from "@/components/Reveal";
import {
  FileCheck2,
  Fingerprint,
  GitBranch,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Goal = {
  title: string;
  description: string;
  icon: LucideIcon;
};

const GOALS: Goal[] = [
  {
    title: "Human approval",
    description:
      "Nothing is published, sent or paid for until a person on your team approves it. AI proposes; you decide.",
    icon: UserCheck,
  },
  {
    title: "Claim checks",
    description:
      "Drafts are scanned for unverifiable or risky claims and surfaced for review before they reach an audience.",
    icon: ShieldCheck,
  },
  {
    title: "Consent awareness",
    description:
      "Campaigns carry consent and opt-out language where it applies, and reminders when records are missing.",
    icon: FileCheck2,
  },
  {
    title: "Organisation-level data separation",
    description:
      "Each organisation's data is kept separate at the organisation level, so accounts never share a working set.",
    icon: GitBranch,
  },
  {
    title: "Audit trails",
    description:
      "Who approved what, and when, is recorded — so you can trace any campaign back through its history.",
    icon: Fingerprint,
  },
];

export function ResponsibilitySection() {
  return (
    <section
      id="responsibility"
      className="px-6 py-20 md:py-28"
      aria-labelledby="responsibility-heading"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.2em] text-accent">
            RESPONSIBILITY
          </p>
          <h2
            id="responsibility-heading"
            className="mt-4 text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
          >
            Designed to keep you in control.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            These are design goals we build towards — not certifications and not
            guarantees.
          </p>
        </Reveal>

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GOALS.map((goal) => (
            <li key={goal.title}>
              <GlassCard className="h-full transition-all duration-300 hover:border-white/25">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-tint">
                  <goal.icon size={20} className="text-accent" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-ink">{goal.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {goal.description}
                </p>
              </GlassCard>
            </li>
          ))}
          <li>
            <GlassCard className="h-full border-primary/40 bg-primary-tint">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10">
                <ShieldCheck size={20} className="text-primary" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-ink">
                An honest limitation
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                AI checks can help your team review work faster, but they do not
                guarantee legal or regulatory compliance. Your organisation
                remains responsible for what it publishes.
              </p>
            </GlassCard>
          </li>
        </ul>
      </div>
    </section>
  );
}
