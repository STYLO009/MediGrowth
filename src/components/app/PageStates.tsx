import type { ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { GlassButton } from "@/components/GlassButton";
import { GlassCard } from "@/components/GlassCard";
import { cx } from "@/lib/utils";

/** Skeleton block for loading states (matches the glass surface). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cx("glass animate-pulse rounded-[16px]", className)}
      aria-hidden="true"
    />
  );
}

/** Standard loading state for data pages. */
export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label={label}>
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

/** Standard error state with retry. */
export function ErrorState({
  message,
  onRetry,
  title = "Something went wrong",
}: {
  message: string;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <GlassCard role="alert">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-2 text-sm text-muted">{message}</p>
      {onRetry && (
        <GlassButton onClick={onRetry} variant="secondary" className="mt-5">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </GlassButton>
      )}
    </GlassCard>
  );
}

/** Standard empty state for data pages. */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <GlassCard className="text-center">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </GlassCard>
  );
}
