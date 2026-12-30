"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { GlassButton } from "@/components/GlassButton";
import { cx } from "@/lib/utils";

const NAV_LINKS = [
  { label: "Platform", href: "#platform" },
  { label: "AI Agents", href: "#ai-agents" },
  { label: "Solutions", href: "#solutions" },
  { label: "Pricing", href: "#pricing" },
] as const;

export function Navbar() {
  const [open, setOpen] = useState(false);

  // Close the mobile menu with Escape for keyboard users.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 px-4 pt-3 sm:px-6">
      <nav
        aria-label="Main"
        className="glass mx-auto flex max-w-6xl items-center justify-between rounded-full py-2 pl-5 pr-2 sm:pl-6"
      >
        <Link
          href="/"
          className="flex items-center gap-2 text-sm font-semibold tracking-tight text-ink"
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-[11px] font-bold text-bg"
          >
            M
          </span>
          MediGrowth AI
        </Link>

        <ul className="hidden items-center gap-7 lg:flex">
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                className="text-sm text-muted transition-colors hover:text-ink"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-2 lg:flex">
          <GlassButton href="/login" variant="ghost" className="px-4 py-2.5">
            Login
          </GlassButton>
          <GlassButton href="/register" className="px-5 py-2.5">
            Get Started
          </GlassButton>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-white/10 lg:hidden"
        >
          {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </nav>

      <div
        id="mobile-menu"
        hidden={!open}
        className="glass mx-auto mt-2 max-w-6xl rounded-[20px] p-4 lg:hidden"
      >
        <ul className="flex flex-col gap-1">
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                onClick={() => setOpen(false)}
                className={cx(
                  "block rounded-xl px-3 py-3 text-base text-ink transition-colors hover:bg-white/10",
                )}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-col gap-2 border-t border-glass-border pt-4">
          <GlassButton
            href="/login"
            variant="secondary"
            onClick={() => setOpen(false)}
            className="w-full"
          >
            Login
          </GlassButton>
          <GlassButton
            href="/register"
            onClick={() => setOpen(false)}
            className="w-full"
          >
            Get Started
          </GlassButton>
        </div>
      </div>
    </header>
  );
}
