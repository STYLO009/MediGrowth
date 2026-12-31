"use client";

import Link from "next/link";
import { Check, Globe, MapPin, Rocket } from "lucide-react";
import { GlassButton } from "@/components/GlassButton";
import { GlassCard } from "@/components/GlassCard";
import { useApp } from "@/components/app/app-context";
import { EmptyState, ErrorState, LoadingState } from "@/components/app/PageStates";
import type { BusinessProfile, BusinessType } from "@/lib/api";

const TYPE_LABEL: Record<BusinessType, string> = {
  hospital: "Hospital",
  clinic: "Clinic",
  doctor: "Doctor practice",
  diagnostic: "Diagnostics",
  pharmacy: "Pharmacy",
  startup: "Health startup",
  agency: "Agency",
};

const CHECKLIST: { label: string; milestone: string; done?: boolean }[] = [
  { label: "Business profile", milestone: "Milestone 2", done: true },
  { label: "Marketing goal → research → strategy", milestone: "Milestone 3" },
  { label: "Content drafts with compliance checks", milestone: "Milestone 3" },
  { label: "Campaigns, calendar & mock publishing", milestone: "Milestone 4" },
  { label: "Leads, consent & follow-ups", milestone: "Milestone 5" },
  { label: "Analytics & dashboard metrics", milestone: "Milestone 6" },
];

function ProfileSummary({ p }: { p: BusinessProfile }) {
  return (
    <GlassCard>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-[0.2em] text-accent">BUSINESS PROFILE</p>
          <h2 className="mt-2 text-xl font-semibold text-ink">{p.brand_name}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span className="rounded-full border border-glass-border bg-white/[0.04] px-2.5 py-0.5 text-xs uppercase tracking-wider">
              {TYPE_LABEL[p.business_type]}
            </span>
            {p.city && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {p.city}
              </span>
            )}
            {p.website && (
              <a
                href={p.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-accent hover:text-ink"
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                {p.website.replace(/^https?:\/\//, "")}
              </a>
            )}
          </div>
        </div>
        <GlassButton href="/app/onboarding" variant="secondary">
          Edit profile
        </GlassButton>
      </div>

      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[14px] border border-glass-border bg-white/[0.03] p-4">
          <dt className="text-xs uppercase tracking-wider text-muted">Services</dt>
          <dd className="mt-2 flex flex-wrap gap-1.5">
            {(p.services ?? []).map((s) => (
              <span
                key={s}
                className="rounded-full border border-glass-border bg-white/[0.05] px-2.5 py-1 text-xs text-ink"
              >
                {s}
              </span>
            ))}
          </dd>
        </div>
        <div className="rounded-[14px] border border-glass-border bg-white/[0.03] p-4">
          <dt className="text-xs uppercase tracking-wider text-muted">Languages</dt>
          <dd className="mt-2 flex flex-wrap gap-1.5">
            {(p.languages ?? []).map((l) => (
              <span
                key={l}
                className="rounded-full border border-glass-border bg-white/[0.05] px-2.5 py-1 text-xs uppercase text-ink"
              >
                {l}
              </span>
            ))}
          </dd>
        </div>
        {p.target_audience && (
          <div className="rounded-[14px] border border-glass-border bg-white/[0.03] p-4 sm:col-span-2">
            <dt className="text-xs uppercase tracking-wider text-muted">Target audience</dt>
            <dd className="mt-1.5 text-sm text-ink">{p.target_audience}</dd>
          </div>
        )}
        {p.description && (
          <div className="rounded-[14px] border border-glass-border bg-white/[0.03] p-4 sm:col-span-2">
            <dt className="text-xs uppercase tracking-wider text-muted">About</dt>
            <dd className="mt-1.5 text-sm text-ink">{p.description}</dd>
          </div>
        )}
      </dl>
    </GlassCard>
  );
}

export default function DashboardPage() {
  const { me, role, loading, error, retry, profile, profileError, retryProfile } = useApp();

  // ----- session states ---------------------------------------------- #
  if (loading) return <LoadingState label="Loading dashboard" />;
  if (error || !me) {
    return <ErrorState message={error ?? "Unknown error"} onRetry={retry} />;
  }

  // ----- profile states ---------------------------------------------- #
  if (profile === undefined) return <LoadingState label="Loading dashboard" />;
  if (profileError) {
    return <ErrorState message={profileError} onRetry={retryProfile} />;
  }
  if (profile === null) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState
          title="Set up your business profile"
          description="Tell the agents who you are, what you offer and who you serve — every research run, strategy and draft starts from it."
          action={
            <GlassButton href="/app/onboarding">
              <Rocket className="h-4 w-4" aria-hidden="true" />
              Start onboarding
            </GlassButton>
          }
        />
      </div>
    );
  }

  const activeOrg = me.organisations.find((o) => o.id === me.active_organisation_id);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Welcome */}
      <GlassCard>
        <p className="text-xs font-medium tracking-[0.2em] text-accent">DASHBOARD</p>
        <h1 className="mt-3 text-2xl font-semibold text-ink">
          Welcome back, {me.user.name.split(" ")[0] ?? "there"}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {activeOrg?.name} · your role: <span className="text-ink">{role ?? "—"}</span>
        </p>
      </GlassCard>

      <ProfileSummary p={profile} />

      {/* Getting started */}
      <GlassCard>
        <h2 className="text-lg font-semibold text-ink">Getting started</h2>
        <p className="mt-1 text-sm text-muted">
          What&apos;s live today and what arrives next.
        </p>
        <ul className="mt-5 space-y-3">
          {CHECKLIST.map((item) => (
            <li key={item.label} className="flex items-start gap-3 text-sm">
              <span
                className={
                  item.done
                    ? "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent"
                    : "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-glass-border text-muted/60"
                }
                aria-hidden="true"
              >
                {item.done ? <Check className="h-3.5 w-3.5" /> : null}
              </span>
              <span className={item.done ? "text-ink" : "text-muted"}>
                {item.label}
                <span className="ml-2 text-xs uppercase tracking-wider text-muted/70">
                  {item.done ? "done" : item.milestone}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-6 border-t border-glass-border pt-4 text-xs text-muted">
          Your profile powers everything the agents do — keep it current.{" "}
          <Link href="/app/onboarding" className="text-accent hover:text-ink">
            Edit business profile
          </Link>
        </p>
      </GlassCard>
    </div>
  );
}
