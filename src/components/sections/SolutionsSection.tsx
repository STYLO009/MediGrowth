import { GlassCard } from "@/components/GlassCard";
import { Reveal } from "@/components/Reveal";
import {
  Building2,
  FlaskConical,
  Hospital,
  Pill,
  Rocket,
  Stethoscope,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Solution = {
  name: string;
  use: string;
  icon: LucideIcon;
};

const SOLUTIONS: Solution[] = [
  {
    name: "Hospitals",
    use: "Coordinate department-level campaigns — from cardiology seminars to international patient outreach — from one calendar.",
    icon: Hospital,
  },
  {
    name: "Clinics",
    use: "Fill appointment slots with reminders and local search campaigns for the treatments you actually offer.",
    icon: Stethoscope,
  },
  {
    name: "Doctors",
    use: "Build a personal practice brand with educational content you review before it is ever posted.",
    icon: Building2,
  },
  {
    name: "Diagnostic Centres",
    use: "Promote health check-up packages with seasonal campaigns and track which enquiries came from which channel.",
    icon: FlaskConical,
  },
  {
    name: "Pharmacies",
    use: "Announce new services, refill reminders and store launches to customers who have opted in.",
    icon: Pill,
  },
  {
    name: "Healthcare Startups",
    use: "Test positioning and messaging across channels before committing a large budget.",
    icon: Rocket,
  },
  {
    name: "Marketing Agencies",
    use: "Run separate workspaces, approval flows and reports for each healthcare client you manage.",
    icon: Users,
  },
];

export function SolutionsSection() {
  return (
    <section id="solutions" className="px-6 py-20 md:py-28" aria-labelledby="solutions-heading">
      <div className="mx-auto max-w-6xl">
        <Reveal className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.2em] text-accent">SOLUTIONS</p>
          <h2
            id="solutions-heading"
            className="mt-4 text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
          >
            Built for every kind of healthcare business.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            One platform, tuned to how your organisation actually markets itself.
          </p>
        </Reveal>

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SOLUTIONS.map((solution) => (
            <li key={solution.name} className="h-full">
              <Reveal className="h-full">
                <GlassCard className="h-full transition-all duration-300 hover:border-white/25 hover:bg-white/[0.07]">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-tint">
                    <solution.icon size={20} className="text-accent" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-ink">{solution.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{solution.use}</p>
                </GlassCard>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
