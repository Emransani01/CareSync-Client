"use client";

import { Button } from "@/components/ui/button";

interface DashboardPaginationProps {
  page: number;
  totalPages: number;
  totalItems?: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  onChange: (page: number) => void;
  label?: string;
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
}: DashboardPaginationProps) {
  if (totalPages <= 1) {
    return null;
  }
  return (
    <nav
      aria-label={label}
      className="mt-6 flex flex-wrap items-center justify-between gap-3"
    >
      <p className="text-xs text-slate-500">
        Page {page} of {totalPages}
        {totalItems !== undefined ? ` · ${totalItems} total` : ""}
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasPreviousPage}
          onClick={() => onChange(page - 1)}
        >
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasNextPage}
          onClick={() => onChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
