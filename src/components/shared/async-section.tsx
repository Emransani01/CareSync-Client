import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

import { ErrorState } from "@/components/shared/error-state";
import { LoadingState } from "@/components/shared/loading-state";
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
}

/** Consistent loading / error / empty rendering for API-backed sections. */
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
}: AsyncSectionProps) {
  if (status === "loading") {
    return <LoadingState label={loadingLabel} />;
  }
  if (status === "error") {
    return (
      <ErrorState
        title={errorTitle}
        description={
          error?.message ??
          "The CareSync API could not be reached. Please try again."
        }
        {...(onRetry ? { onRetry } : {})}
      />
    );
  }
  if (isEmpty) {
    return (
      <div
        role="status"
        className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-10 text-center"
      >
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
          <Inbox aria-hidden="true" className="size-6" />
        </span>
        <p className="mt-4 font-heading text-lg font-bold text-slate-800">
          {emptyTitle}
        </p>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          {emptyDescription}
        </p>
      </div>
    );
  }
  return <>{children}</>;
}
