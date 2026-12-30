import Link from "next/link";
import { GlassButton } from "@/components/GlassButton";
import { GlassPanel } from "@/components/GlassPanel";
import { ArrowLeft, Clock } from "lucide-react";

type ComingSoonScreenProps = {
  title: string;
  description: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
};

/**
 * Shared "Coming soon" screen used by /login and /register.
 * Frontend only — no authentication is wired up.
 */
export function ComingSoonScreen({
  title,
  description,
  primaryLabel,
  primaryHref,
  secondaryLabel,
  secondaryHref,
}: ComingSoonScreenProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="px-6 pt-6">
        <nav aria-label="Main" className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-ink">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-[11px] font-bold text-bg"
            >
              M
            </span>
            MediGrowth AI
          </Link>
          <GlassButton href="/" variant="ghost" className="px-3 py-2 text-sm">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to home
          </GlassButton>
        </nav>
      </header>

      <main
        id="main"
        className="flex flex-1 items-center justify-center px-6 py-16"
      >
        <GlassPanel accent className="w-full max-w-md text-center">
          <span className="mx-auto inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-accent">
            <Clock size={12} aria-hidden="true" />
            Coming soon
          </span>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">{description}</p>

          <div className="mt-8 flex flex-col gap-3">
            <GlassButton href={primaryHref} className="w-full">
              {primaryLabel}
            </GlassButton>
            <GlassButton href={secondaryHref} variant="secondary" className="w-full">
              {secondaryLabel}
            </GlassButton>
          </div>

          <p className="mt-6 border-t border-glass-border pt-4 text-xs leading-relaxed text-muted">
            This is a frontend preview. Accounts, authentication and any real
            sign-in flow are not live yet.
          </p>
        </GlassPanel>
      </main>
    </div>
  );
}
