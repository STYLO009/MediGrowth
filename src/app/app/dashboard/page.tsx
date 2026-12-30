"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { GlassButton } from "@/components/GlassButton";
import { GlassCard } from "@/components/GlassCard";
import { ApiError, auth, type Me } from "@/lib/api";

/**
 * Milestone 1 shell: proves the auth flow end to end.
 * The full app layout and screens arrive in Milestone 2.
 */
export default function DashboardPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    auth
      .me()
      .then((data) => {
        if (cancelled) return;
        setMe(data);
        setLoading(false);
      })
      .catch((err: ApiError) => {
        if (cancelled) return;
        if (err.status === 401) {
          router.replace("/login");
          return;
        }
        setError(err.message);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    auth
      .me()
      .then((data) => {
        setMe(data);
        setLoading(false);
      })
      .catch((err: ApiError) => {
        if (err.status === 401) {
          router.replace("/login");
          return;
        }
        setError(err.message);
        setLoading(false);
      });
  }, [router]);

  async function logout() {
    setLoggingOut(true);
    try {
      await auth.logout();
    } catch {
      /* session may already be gone */
    }
    router.replace("/");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-16">
        <div className="glass h-40 animate-pulse rounded-[20px]" aria-busy="true" aria-label="Loading" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-16">
        <GlassCard>
          <h1 className="text-lg font-semibold text-ink">Couldn&apos;t load your session</h1>
          <p className="mt-2 text-sm text-muted">{error}</p>
          <GlassButton onClick={retry} className="mt-5">
            Try again
          </GlassButton>
        </GlassCard>
      </div>
    );
  }

  const activeOrg = me?.organisations.find((o) => o.id === me.active_organisation_id);

  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <GlassCard>
        <p className="text-xs font-medium tracking-[0.2em] text-accent">MILESTONE 1 SHELL</p>
        <h1 className="mt-3 text-2xl font-semibold text-ink">
          Welcome, {me?.user.name ?? "there"}
        </h1>
        <p className="mt-2 text-sm text-muted">
          Signed in as {me?.user.email}. The full app layout arrives in Milestone 2 — this screen
          confirms your session, organisation and role are working end to end.
        </p>

        <dl className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-[14px] border border-glass-border bg-white/[0.03] p-4">
            <dt className="text-xs uppercase tracking-wider text-muted">Active organisation</dt>
            <dd className="mt-1 text-sm font-medium text-ink">{activeOrg?.name ?? "—"}</dd>
          </div>
          <div className="rounded-[14px] border border-glass-border bg-white/[0.03] p-4">
            <dt className="text-xs uppercase tracking-wider text-muted">Your role</dt>
            <dd className="mt-1 text-sm font-medium text-ink">{activeOrg?.role ?? "—"}</dd>
          </div>
          <div className="rounded-[14px] border border-glass-border bg-white/[0.03] p-4">
            <dt className="text-xs uppercase tracking-wider text-muted">Organisations</dt>
            <dd className="mt-1 text-sm font-medium text-ink">
              {me?.organisations.length ?? 0}
            </dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-wrap gap-3">
          <GlassButton onClick={logout} disabled={loggingOut} variant="secondary">
            {loggingOut ? "Signing out…" : "Sign out"}
          </GlassButton>
          <GlassButton href="/" variant="ghost">
            Back to website
          </GlassButton>
        </div>
      </GlassCard>

      <p className="mt-6 text-center text-xs text-muted">
        Looking for your dashboard data? It arrives with Milestone 2 (onboarding &amp; app layout).{" "}
        <Link href="/" className="hover:text-ink">
          Home
        </Link>
      </p>
    </div>
  );
}
