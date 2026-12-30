import type { ReactNode } from "react";
import { cx } from "@/lib/utils";

type GlassPanelProps = {
  children: ReactNode;
  className?: string;
  /** Adds a subtle violet top accent line. */
  accent?: boolean;
  /** Renders as a <section>-like landmark with an accessible label. */
  as?: "div" | "section" | "aside";
  "aria-label"?: string;
};

/**
 * Large glass surface used for the agent detail panel, dashboard preview
 * and the workflow simulation stage.
 */
export function GlassPanel({
  children,
  className,
  accent = false,
  as: Tag = "div",
  "aria-label": ariaLabel,
}: GlassPanelProps) {
  return (
    <Tag
      aria-label={ariaLabel}
      className={cx(
        "glass relative rounded-[20px] p-6 md:p-8",
        accent && "before:absolute before:inset-x-6 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-primary before:to-transparent",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
