"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Rocket } from "lucide-react";
import { GlassButton } from "@/components/GlassButton";
import { GlassCard } from "@/components/GlassCard";
import { useApp } from "@/components/app/app-context";
import { ErrorState, LoadingState } from "@/components/app/PageStates";
import {
  ApiError,
  profile as profileApi,
  type BusinessProfile,
  type BusinessProfileInput,
  type BusinessType,
} from "@/lib/api";
import { cx } from "@/lib/utils";

const TYPES: { value: BusinessType; label: string }[] = [
  { value: "hospital", label: "Hospital" },
  { value: "clinic", label: "Clinic" },
  { value: "doctor", label: "Doctor practice" },
  { value: "diagnostic", label: "Diagnostics" },
  { value: "pharmacy", label: "Pharmacy" },
  { value: "startup", label: "Health startup" },
  { value: "agency", label: "Agency" },
];

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "hi", label: "Hindi" },
  { value: "bn", label: "Bengali" },
];

const inputClass =
  "w-full rounded-[14px] border border-glass-border bg-white/[0.04] px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/60 outline-none transition-colors focus:border-primary/60";

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink">
        {label}
        {required && <span className="ml-1 text-accent">*</span>}
      </span>
      {hint && <span className="mt-0.5 block text-xs text-muted">{hint}</span>}
      <span className="mt-1.5 block">{children}</span>
    </label>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
        active
          ? "border-primary/70 bg-primary-tint text-ink"
          : "border-glass-border bg-white/[0.03] text-muted hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function parseCsv(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * The form itself. Mounted with a key of (org, profile id) so each
 * combination starts from fresh initial values — no effects needed to
 * prefill, which keeps react-hooks/set-state-in-effect happy.
 */
function ProfileForm({ initial }: { initial: BusinessProfile | null }) {
  const router = useRouter();
  const { setProfile } = useApp();
  const isNew = initial === null;

  const [businessType, setBusinessType] = useState<BusinessType>(
    initial?.business_type ?? "clinic",
  );
  const [brandName, setBrandName] = useState(initial?.brand_name ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [languages, setLanguages] = useState<string[]>(initial?.languages ?? ["en"]);
  const [services, setServices] = useState((initial?.services ?? []).join(", "));
  const [audience, setAudience] = useState(initial?.target_audience ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [website, setWebsite] = useState(initial?.website ?? "");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaveError(null);
    setSaved(false);

    const payload: BusinessProfileInput = {
      business_type: businessType,
      brand_name: brandName,
      city: city || null,
      languages,
      description: description || null,
      services: parseCsv(services),
      target_audience: audience || null,
      website: website || null,
    };

    setSaving(true);
    try {
      const savedProfile = await profileApi.save(payload);
      // Update the shared cache before navigating: the dashboard reads it
      // straight from context, so there is no refetch race to lose.
      setProfile(savedProfile);
      if (isNew) {
        router.replace("/app/dashboard");
        return;
      }
      setSaved(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setSaveError(err instanceof Error ? err.message : "Couldn't save the profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <GlassCard className="space-y-5">
        {/* Business type */}
        <fieldset>
          <legend className="text-sm font-medium text-ink">
            Business type<span className="ml-1 text-accent">*</span>
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <Chip
                key={t.value}
                active={businessType === t.value}
                onClick={() => setBusinessType(t.value)}
              >
                {t.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        {/* Name + city */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Brand name" required>
            <input
              id="brand-name"
              type="text"
              required
              maxLength={255}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Sunrise Multi-Speciality Clinic"
              className={inputClass}
            />
          </Field>
          <Field label="City">
            <input
              id="city"
              type="text"
              maxLength={120}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Kolkata"
              className={inputClass}
            />
          </Field>
        </div>

        {/* Languages */}
        <fieldset>
          <legend className="text-sm font-medium text-ink">
            Languages you market in
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {LANGUAGES.map((l) => (
              <Chip
                key={l.value}
                active={languages.includes(l.value)}
                onClick={() =>
                  setLanguages((prev) =>
                    prev.includes(l.value)
                      ? prev.filter((v) => v !== l.value)
                      : [...prev, l.value],
                  )
                }
              >
                {l.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        {/* Services */}
        <Field
          label="Services"
          hint="Comma-separated, e.g. Cardiology, Dermatology, Paediatrics"
        >
          <input
            id="services"
            type="text"
            value={services}
            onChange={(e) => setServices(e.target.value)}
            placeholder="Cardiology, Dermatology"
            className={inputClass}
          />
        </Field>

        {/* Audience */}
        <Field label="Target audience" hint="Who are you trying to reach?">
          <input
            id="audience"
            type="text"
            maxLength={2000}
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            placeholder="Families in North Kolkata looking for affordable check-ups"
            className={inputClass}
          />
        </Field>

        {/* Description */}
        <Field label="About your business" hint="A short paragraph the agents can draw on.">
          <textarea
            id="description"
            rows={4}
            maxLength={4000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="We run a multi-speciality outpatient clinic with evening hours…"
            className={cx(inputClass, "resize-y")}
          />
        </Field>

        {/* Website */}
        <Field label="Website" hint="Must start with http:// or https://">
          <input
            id="website"
            type="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://sunrise.example.com"
            className={inputClass}
          />
        </Field>
      </GlassCard>

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <GlassButton type="submit" disabled={saving}>
          {saving ? "Saving…" : isNew ? "Save & continue" : "Save changes"}
        </GlassButton>
        {!isNew && (
          <GlassButton
            type="button"
            variant="ghost"
            onClick={() => router.push("/app/dashboard")}
          >
            Cancel
          </GlassButton>
        )}
        {saved && !saving && (
          <span role="status" className="inline-flex items-center gap-1.5 text-sm text-accent">
            Saved ✓
          </span>
        )}
      </div>

      {saveError && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {saveError}
        </p>
      )}
    </form>
  );
}

export default function OnboardingPage() {
  const { me, profile, profileError, retryProfile } = useApp();
  const activeOrgId = me?.active_organisation_id ?? "org";

  if (profile === undefined) {
    return <LoadingState label="Loading business profile" />;
  }
  if (profileError) {
    return (
      <ErrorState
        message={profileError}
        onRetry={retryProfile}
        title="Couldn't load your business profile"
      />
    );
  }

  const isNew = profile === null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <GlassCard>
        <div className="flex items-start gap-4">
          <span className="rounded-[14px] border border-glass-border bg-white/[0.04] p-3">
            <Rocket className="h-6 w-6 text-accent" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-accent">
              {isNew ? "GET STARTED" : "BUSINESS PROFILE"}
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-ink">
              {isNew ? "Tell us about your business" : "Edit your business profile"}
            </h1>
            <p className="mt-2 text-sm text-muted">
              This powers every AI agent — research, strategy and content all start from
              here. You can change it any time.
            </p>
          </div>
        </div>
      </GlassCard>

      <ProfileForm
        key={`${activeOrgId}:${profile?.id ?? "new"}`}
        initial={profile}
      />
    </div>
  );
}
