import type { ReactNode } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { InlineLoader, LoadingState } from "@/components/shared/loading-state";
import type { ApiResourceStatus } from "@/lib/hooks/use-api-resource";

interface AsyncSectionProps {
  status: ApiResourceStatus;
  error?: Error | null;
  isEmpty?: boolean;
  loadingLabel?: string;
  errorTitle?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  onRetry?: () => void;
  children: ReactNode;
  /**
   * Optional content-shaped skeleton shown on first load instead of the
   * generic spinner. The loading label stays in the accessibility tree.
   */
  skeleton?: ReactNode;
  /**
   * True while a resource is re-fetching with previous data still available
   * (filters, pagination, reload). Keeps the current content on screen and
   * adds an inline loading announcement instead of collapsing the layout.
   */
  isRefreshing?: boolean;
  refreshingLabel?: string;
  emptyAction?: ReactNode;
  emptyIcon?: ReactNode;
  compact?: boolean;
}

/**
 * Consistent loading / error / empty rendering for API-backed sections.
 *
 * - First load: skeleton (when supplied) or accessible spinner.
 * - Refresh with stale data: existing content plus inline loader.
 * - Error: friendly error card with retry.
 * - Empty: dashed empty state with optional next-step action.
 */
export function AsyncSection({
  status,
  error,
  isEmpty = false,
  loadingLabel = "Loading…",
  errorTitle = "Something went wrong",
  emptyTitle = "Nothing here yet",
  emptyDescription = "There is no data to show right now.",
  onRetry,
  children,
  skeleton,
  isRefreshing = false,
  refreshingLabel,
  emptyAction,
  emptyIcon,
  compact = false,
}: AsyncSectionProps) {
  if (status === "loading" && isRefreshing) {
    return (
      <div aria-busy="true" className="space-y-4">
        <div className="flex justify-end">
          <InlineLoader label={refreshingLabel ?? loadingLabel} />
        </div>
        {children}
      </div>
    );
  }
  if (status === "loading") {
    if (skeleton) {
      // Shared skeleton components render their own accessible status label, so
      // do not duplicate the announcement here.
      return <div className="w-full">{skeleton}</div>;
    }
    return (
      <LoadingState
        label={loadingLabel}
        size={compact ? "sm" : "md"}
        className={compact ? "py-6" : undefined}
      />
    );
  }
  if (status === "error") {
    return (
      <ErrorState
        title={errorTitle}
        description={
          error?.message ??
          "The CareSync API could not be reached. Please try again."
        }
        onRetry={onRetry}
        className={compact ? "rounded-2xl px-5 py-7" : undefined}
      />
    );
  }
  if (isEmpty) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
        icon={emptyIcon}
        compact={compact}
      />
    );
  }
  return <>{children}</>;
}
