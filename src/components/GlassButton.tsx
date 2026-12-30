"use client";

import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "@/lib/utils";

export type GlassButtonVariant = "primary" | "secondary" | "ghost";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-medium leading-none transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent disabled:opacity-50 disabled:pointer-events-none";

const variants: Record<GlassButtonVariant, string> = {
  primary:
    "bg-primary-deep text-ink shadow-[0_8px_30px_rgba(91,63,232,0.35)] hover:bg-[#6d51ff] hover:shadow-[0_8px_34px_rgba(124,92,255,0.45)]",
  secondary: "glass text-ink hover:bg-white/10 hover:border-white/25",
  ghost: "text-muted hover:text-ink",
};

type CommonProps = {
  variant?: GlassButtonVariant;
  className?: string;
  children: ReactNode;
};

type ButtonProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

type LinkProps = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children" | "href"> & {
    href: string;
  };

/**
 * Glass button. Pass `href` to render a Next.js Link with identical styling;
 * otherwise renders a real <button>.
 */
export function GlassButton(props: ButtonProps | LinkProps) {
  const classes = cx(base, variants[props.variant ?? "primary"], props.className);

  if ("href" in props) {
    const { href, children, ...anchorRest } = props;
    delete anchorRest.variant;
    delete anchorRest.className;
    return (
      <Link href={href} className={classes} {...anchorRest}>
        {children}
      </Link>
    );
  }

  const { children, ...buttonRest } = props;
  delete buttonRest.variant;
  delete buttonRest.className;
  return (
    <button type="button" className={classes} {...buttonRest}>
      {children}
    </button>
  );
}
