"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { GlassButton } from "@/components/GlassButton";
import { GlassCard } from "@/components/GlassCard";
import { ApiError, auth } from "@/lib/api";

const inputClass =
  "w-full rounded-[14px] border border-glass-border bg-white/[0.04] px-4 py-3 text-sm text-ink placeholder:text-muted/70 outline-none transition-colors focus:border-accent/60 focus:bg-white/[0.06]";

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await auth.register({
        name: name.trim(),
        email: email.trim(),
        password,
        organisation_name: orgName.trim() || undefined,
      });
      // Fresh accounts have no business profile yet — start onboarding.
      router.push("/app/onboarding");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-6 py-16">
      <GlassCard className="w-full max-w-md p-8">
        <p className="text-xs font-medium tracking-[0.2em] text-accent">GET STARTED</p>
        <h1 className="mt-3 text-2xl font-semibold text-ink">Create your account</h1>
        <p className="mt-2 text-sm text-muted">
          Set up your organisation — you can invite your team afterwards.
        </p>

        <form onSubmit={onSubmit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="name" className="mb-1.5 block text-sm text-muted">
              Your name
            </label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              placeholder="Asha Verma"
            />
          </div>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm text-muted">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              placeholder="you@clinic.com"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm text-muted">
              Password <span className="text-muted/70">(min. 8 characters)</span>
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              placeholder="••••••••"
            />
          </div>
          <div>
            <label htmlFor="org" className="mb-1.5 block text-sm text-muted">
              Organisation name <span className="text-muted/70">(optional)</span>
            </label>
            <input
              id="org"
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className={inputClass}
              placeholder="Sunrise Multi-Speciality Clinic"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-[14px] border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {error}
            </p>
          )}

          <GlassButton type="submit" disabled={loading} className="w-full">
            {loading ? "Creating account…" : "Create account"}
          </GlassButton>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login" className="text-accent hover:text-ink">
            Sign in
          </Link>
        </p>
        <p className="mt-4 text-center text-xs text-muted">
          <Link href="/" className="hover:text-ink">
            ← Back to home
          </Link>
        </p>
      </GlassCard>
    </div>
  );
}
