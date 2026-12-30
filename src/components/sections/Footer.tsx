import Link from "next/link";

const FOOTER_LINKS = [
  {
    heading: "Product",
    links: [
      { label: "Platform", href: "/#platform" },
      { label: "AI Agents", href: "/#ai-agents" },
      { label: "Workflow", href: "/#workflow" },
      { label: "Responsibility", href: "/#responsibility" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "Solutions", href: "/#solutions" },
      { label: "Pricing", href: "/#pricing" },
      { label: "Get Started", href: "/#get-started" },
    ],
  },
  {
    heading: "Account",
    links: [
      { label: "Login", href: "/login" },
      { label: "Register", href: "/register" },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-glass-border px-6 py-12">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-ink">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-[11px] font-bold text-bg"
              >
                M
              </span>
              MediGrowth AI
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              The intelligent growth engine for modern healthcare businesses in
              India. AI proposes — a person approves.
            </p>
          </div>

          {FOOTER_LINKS.map((group) => (
            <nav key={group.heading} aria-label={group.heading}>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-accent">
                {group.heading}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted transition-colors hover:text-ink"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-glass-border pt-6">
          <p className="text-xs text-muted">
            © 2026 MediGrowth AI. All rights reserved.
          </p>
          <p className="text-xs text-muted">
            Frontend demo — no campaigns are actually run from this site.
          </p>
        </div>
      </div>
    </footer>
  );
}
