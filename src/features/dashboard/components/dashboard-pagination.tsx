"use client";

import { InlineLoader } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";

interface DashboardPaginationProps {
  page: number;
  totalPages: number;
  totalItems?: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  onChange: (page: number) => void;
  label?: string;
  /** True while the selected page is loading; buttons stay visible but disabled. */
  loading?: boolean;
  loadingLabel?: string;
}

/** Shared prev/next pagination for dashboard lists. */
export function DashboardPagination({
  page,
  totalPages,
  totalItems,
  hasNextPage,
  hasPreviousPage,
  onChange,
  label = "Results pages",
  loading = false,
  loadingLabel = "Loading page…",
}: DashboardPaginationProps) {
  if (totalPages <= 1) {
    return null;
  }
  return (
    <nav
      aria-label={label}
      aria-busy={loading || undefined}
      className="mt-6 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs text-slate-500">
          Page {page} of {totalPages}
          {totalItems !== undefined ? ` · ${totalItems} total` : ""}
        </p>
        {loading ? <InlineLoader label={loadingLabel} /> : null}
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasPreviousPage || loading}
          onClick={() => onChange(page - 1)}
        >
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasNextPage || loading}
          onClick={() => onChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
