"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Bot,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PenTool,
  Rocket,
  Search,
  Settings,
  ShieldCheck,
  Target,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { GlassButton } from "@/components/GlassButton";
import { GlassCard } from "@/components/GlassCard";
import { AppContext, type AppState } from "@/components/app/app-context";
import { ApiError, auth, organisations, profile as profileApi, type BusinessProfile, type Me, type Role } from "@/lib/api";
import { cx } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [
      { href: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/app/onboarding", label: "Business profile", icon: Rocket },
    ],
  },
  {
    section: "AI workspace",
    items: [
      { href: "/app/agents", label: "Agents", icon: Bot },
      { href: "/app/research", label: "Research", icon: Search },
      { href: "/app/strategy", label: "Strategy", icon: Target },
      { href: "/app/approvals", label: "Approvals", icon: ShieldCheck },
    ],
  },
  {
    section: "Execution",
    items: [
      { href: "/app/campaigns", label: "Campaigns", icon: Megaphone },
      { href: "/app/content", label: "Content", icon: PenTool },
      { href: "/app/calendar", label: "Calendar", icon: CalendarDays },
    ],
  },
  {
    section: "Growth",
    items: [
      { href: "/app/leads", label: "Leads", icon: Users },
      { href: "/app/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    section: "System",
    items: [{ href: "/app/settings", label: "Settings", icon: Settings }],
  },
];

const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  editor: "Editor",
  reviewer: "Reviewer",
  viewer: "Viewer",
};

function pageLabel(pathname: string): string {
  for (const group of NAV) {
    for (const item of group.items) {
      if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return item.label;
    }
  }
  return "Dashboard";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<{ me: Me | null; loading: boolean; error: string | null }>({
    me: null,
    loading: true,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);
  const [profileState, setProfileState] = useState<{
    data: BusinessProfile | null | undefined;
    error: string | null;
  }>({ data: undefined, error: null });
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const orgButtonRef = useRef<HTMLButtonElement>(null);
  const activeOrgId = state.me?.active_organisation_id ?? null;

  useEffect(() => {
    let cancelled = false;
    auth
      .me()
      .then((me) => {
        if (!cancelled) setState({ me, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setState({
          me: null,
          loading: false,
          error: err instanceof Error ? err.message : "Something went wrong",
        });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, router]);

  // Business profile of the active organisation, owned here (the app layout
  // stays mounted across /app/* navigations, unlike page components which
  // are preserved hidden with their own state).
  useEffect(() => {
    if (!activeOrgId) return;
    let cancelled = false;
    profileApi
      .get()
      .then((p) => {
        if (!cancelled) setProfileState({ data: p, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setProfileState((s) => ({
          ...s,
          error: err instanceof Error ? err.message : "Something went wrong",
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [activeOrgId, profileAttempt, router]);

  // Close the org menu on outside click.
  useEffect(() => {
    if (!orgMenuOpen) return;
    function onDocClick(event: MouseEvent) {
      if (
        orgButtonRef.current &&
        !orgButtonRef.current.contains(event.target as Node) &&
        !(event.target as HTMLElement).closest("[data-org-menu]")
      ) {
        setOrgMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [orgMenuOpen]);

  const activeOrg = state.me?.organisations.find(
    (o) => o.id === state.me?.active_organisation_id,
  );
  const role = activeOrg?.role ?? null;

  async function switchOrg(id: string) {
    if (!state.me || id === state.me.active_organisation_id || switching) return;
    setSwitching(true);
    setSwitchError(null);
    try {
      await organisations.activate(id);
      // Drop the previous org's profile immediately so nothing flashes
      // across the tenant boundary while the new one loads.
      setProfileState({ data: undefined, error: null });
      setState((s) => (s.me ? { ...s, me: { ...s.me, active_organisation_id: id } } : s));
      router.refresh();
    } catch (err) {
      setSwitchError(err instanceof Error ? err.message : "Switch failed");
    } finally {
      setSwitching(false);
      setOrgMenuOpen(false);
    }
  }

  async function signOut() {
    try {
      await auth.logout();
    } catch {
      /* session may already be gone */
    }
    router.replace("/");
    router.refresh();
  }

  const appState: AppState = {
    me: state.me,
    loading: state.loading,
    error: state.error,
    retry: () => {
      // Clearing + loading live in the event handler, not the effect
      // (react-hooks/set-state-in-effect).
      setState((s) => ({ ...s, loading: true, error: null }));
      setAttempt((a) => a + 1);
    },
    role,
    profile: profileState.data,
    profileError: profileState.error,
    retryProfile: () => {
      setProfileState({ data: undefined, error: null });
      setProfileAttempt((a) => a + 1);
    },
    setProfile: (p: BusinessProfile) => setProfileState({ data: p, error: null }),
  };

  // ----- loading ----------------------------------------------------- #
  if (state.loading) {
    return (
      <div className="flex min-h-screen animate-pulse" aria-busy="true" aria-label="Loading">
        <div className="hidden w-72 border-r border-glass-border bg-white/[0.02] lg:block" />
        <div className="flex-1 space-y-4 p-6">
          <div className="glass h-12 rounded-[16px]" />
          <div className="glass h-72 rounded-[20px]" />
        </div>
      </div>
    );
  }

  // ----- error ------------------------------------------------------- #
  if (state.error || !state.me) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <GlassCard className="w-full max-w-md text-center">
          <h1 className="text-lg font-semibold text-ink">Couldn&apos;t load your session</h1>
          <p className="mt-2 text-sm text-muted">{state.error ?? "Unknown error"}</p>
          <div className="mt-6 flex justify-center gap-3">
            <GlassButton onClick={() => setAttempt((a) => a + 1)}>Try again</GlassButton>
            <GlassButton href="/" variant="ghost">
              Back to website
            </GlassButton>
          </div>
        </GlassCard>
      </div>
    );
  }

  const me = state.me;

  // ----- shell ------------------------------------------------------- #
  return (
    <AppContext.Provider value={appState}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary-deep focus:px-4 focus:py-2 focus:text-sm focus:text-ink"
      >
        Skip to content
      </a>

      <div className="flex min-h-screen">
        {/* Mobile overlay */}
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/60 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Sidebar */}
        <aside
          className={cx(
            "fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-glass-border bg-[#090d1d]/95 backdrop-blur-xl transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between px-5 py-5">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="text-sm font-semibold tracking-wide text-ink"
            >
              Medi<span className="text-accent">Growth</span>
              <span className="ml-1.5 text-xs font-normal text-muted">AI</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="rounded-full p-2 text-muted hover:text-ink lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-6" aria-label="Application">
            {NAV.map((group) => (
              <div key={group.section}>
                <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-muted/70">
                  {group.section}
                </p>
                <ul className="space-y-1">
                  {group.items.map((item) => {
                    const active =
                      pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setMobileOpen(false)}
                          className={cx(
                            "flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-sm transition-colors",
                            active
                              ? "bg-white/[0.07] text-ink"
                              : "text-muted hover:bg-white/[0.04] hover:text-ink",
                          )}
                        >
                          <item.icon
                            className={cx("h-5 w-5 shrink-0", active ? "text-accent" : "")}
                            aria-hidden="true"
                          />
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          <div className="border-t border-glass-border px-5 py-4">
            <p className="truncate text-sm font-medium text-ink">{me.user.name}</p>
            <p className="truncate text-xs text-muted">{me.user.email}</p>
          </div>
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-glass-border bg-bg/80 backdrop-blur-xl">
            <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
                className="rounded-full p-2 text-muted hover:text-ink lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <h1 className="hidden text-sm font-medium text-muted sm:block">
                {pageLabel(pathname)}
              </h1>

              <div className="ml-auto flex items-center gap-2 sm:gap-3">
                {/* Organisation switcher */}
                <div className="relative">
                  <button
                    ref={orgButtonRef}
                    type="button"
                    onClick={() => setOrgMenuOpen((v) => !v)}
                    aria-haspopup="menu"
                    aria-expanded={orgMenuOpen}
                    aria-label="Switch organisation"
                    className="flex max-w-[11rem] items-center gap-2 rounded-full border border-glass-border bg-white/[0.04] px-3 py-2 text-sm text-ink transition-colors hover:bg-white/[0.07] sm:max-w-[16rem]"
                  >
                    <Building2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    <span className="truncate">{activeOrg?.name ?? "No organisation"}</span>
                    <ChevronDown
                      className={cx(
                        "h-4 w-4 shrink-0 text-muted transition-transform",
                        orgMenuOpen && "rotate-180",
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {orgMenuOpen && (
                    <div
                      data-org-menu
                      role="menu"
                      className="absolute right-0 top-full z-50 mt-2 w-72 rounded-[16px] border border-glass-border bg-[#0b0f22] p-2 shadow-2xl"
                    >
                      <p className="px-2 pb-1.5 pt-1 text-[11px] font-medium uppercase tracking-[0.18em] text-muted/70">
                        Organisations
                      </p>
                      {me.organisations.map((org) => {
                        const isActive = org.id === me.active_organisation_id;
                        return (
                          <button
                            key={org.id}
                            type="button"
                            role="menuitem"
                            disabled={switching}
                            onClick={() => switchOrg(org.id)}
                            className={cx(
                              "flex w-full items-center gap-2 rounded-[12px] px-2.5 py-2.5 text-left text-sm transition-colors",
                              isActive
                                ? "bg-primary-tint text-ink"
                                : "text-muted hover:bg-white/[0.05] hover:text-ink",
                            )}
                          >
                            <span className="min-w-0 flex-1 truncate">{org.name}</span>
                            <span className="text-xs text-muted">{ROLE_LABEL[org.role]}</span>
                            {isActive && (
                              <Check className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                      {switchError && (
                        <p role="alert" className="px-2.5 pb-1 pt-1.5 text-xs text-red-300">
                          {switchError}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Role badge */}
                {role && (
                  <span className="hidden rounded-full border border-glass-border bg-white/[0.04] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-muted sm:inline-block">
                    {ROLE_LABEL[role]}
                  </span>
                )}

                {/* Sign out */}
                <button
                  type="button"
                  onClick={signOut}
                  aria-label="Sign out"
                  className="rounded-full border border-glass-border bg-white/[0.04] p-2 text-muted transition-colors hover:text-ink"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </header>

          <main id="main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    </AppContext.Provider>
  );
}
