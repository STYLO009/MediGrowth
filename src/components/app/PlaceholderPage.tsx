import type { LucideIcon } from "lucide-react";
import { GlassCard } from "@/components/GlassCard";

/**
 * Landing page for app sections that arrive in later milestones.
 * Keeps navigation honest: every route exists and explains what will
 * live there instead of 404-ing.
 */
export function PlaceholderPage({
  icon: Icon,
  milestone,
  title,
  description,
  bullets,
}: {
  icon: LucideIcon;
  milestone: string;
  title: string;
  description: string;
  bullets?: string[];
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <GlassCard>
        <div className="flex items-start gap-4">
          <span className="rounded-[14px] border border-glass-border bg-white/[0.04] p-3">
            <Icon className="h-6 w-6 text-accent" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-[0.2em] text-accent">{milestone}</p>
            <h1 className="mt-2 text-2xl font-semibold text-ink">{title}</h1>
            <p className="mt-2 text-sm text-muted">{description}</p>
          </div>
        </div>

        {bullets && bullets.length > 0 && (
          <ul className="mt-6 space-y-2 border-t border-glass-border pt-5">
            {bullets.map((bullet) => (
              <li key={bullet} className="flex items-start gap-2.5 text-sm text-muted">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70" aria-hidden="true" />
                {bullet}
              </li>
            ))}
          </ul>
        )}
      </GlassCard>
    </div>
  );
}
