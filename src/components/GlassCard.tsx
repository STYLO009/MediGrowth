import type { ReactNode } from "react";
import { cx } from "@/lib/utils";

type GlassCardProps = {
  children: ReactNode;
  className?: string;
  /** Optional accent tint for highlighted cards (e.g. recommended plan). */
  highlighted?: boolean;
};

/**
 * Standard glass surface: fill rgba(255,255,255,0.05),
 * border rgba(255,255,255,0.12), 16px blur, 20px radius.
 */
export function GlassCard({ children, className, highlighted = false }: GlassCardProps) {
  return (
    <div
      className={cx(
        "glass rounded-[20px] p-6 transition-colors duration-300",
        highlighted && "border-primary/60 bg-primary-tint",
        className,
      )}
    >
      {children}
    </div>
  );
}
