import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface SkeletonStatusProps {
  label: string;
  className?: string;
  children: ReactNode;
}

/**
 * Wraps skeleton placeholders in an accessible status region. The label is
 * rendered for assistive technology (and tests) while the visual placeholders
 * stay hidden from the accessibility tree.
 */
function SkeletonStatus({ label, className, children }: SkeletonStatusProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn("w-full", className)}
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

interface SkeletonBlockProps {
  label?: string;
  className?: string;
  count?: number;
}

/** Grid of card placeholders for specialist, department, and clinic lists. */
export function CardGridSkeleton({
  label = "Loading cards…",
  className,
  count = 6,
}: SkeletonBlockProps) {
  return (
    <SkeletonStatus label={label} className={className}>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: count }).map((_, index) => (
          <li
            key={index}
            className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft"
          >
            <Skeleton className="aspect-[5/4] w-full rounded-2xl" />
            <div className="mt-4 space-y-2.5">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3.5 w-1/2" />
              <div className="flex gap-2 pt-1">
                <Skeleton className="h-7 w-24 rounded-full" />
                <Skeleton className="h-7 w-20 rounded-full" />
              </div>
              <div className="flex items-center justify-between gap-3 pt-2">
                <Skeleton className="h-9 w-24" />
                <Skeleton className="h-9 w-28 rounded-full" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </SkeletonStatus>
  );
}

/** Stack of list-row placeholders for appointments, payments, and queue items. */
export function ListSkeleton({
  label = "Loading…",
  className,
  count = 4,
}: SkeletonBlockProps) {
  return (
    <SkeletonStatus label={label} className={className}>
      <ul className="grid gap-4">
        {Array.from({ length: count }).map((_, index) => (
          <li
            key={index}
            className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
          >
            <div className="flex items-start gap-4">
              <Skeleton className="size-12 shrink-0 rounded-2xl" />
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Skeleton className="h-5 w-1/3 min-w-32" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3.5 w-1/2" />
                <div className="flex flex-wrap gap-2 pt-1">
                  <Skeleton className="h-9 w-28 rounded-full" />
                  <Skeleton className="h-9 w-24 rounded-full" />
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </SkeletonStatus>
  );
}

/** Stat-card grid placeholder for dashboards and analytics. */
export function StatGridSkeleton({
  label = "Loading summary metrics…",
  className,
  count = 4,
}: SkeletonBlockProps) {
  return (
    <SkeletonStatus label={label} className={className}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
          >
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="size-10 rounded-2xl" />
            </div>
            <Skeleton className="mt-4 h-8 w-20" />
            <Skeleton className="mt-2 h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div
            key={index}
            className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
          >
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-4 h-36 w-full rounded-2xl" />
          </div>
        ))}
      </div>
    </SkeletonStatus>
  );
}

interface TableSkeletonProps {
  label?: string;
  className?: string;
  rows?: number;
  columns?: number;
}

/** Table/list placeholder for admin management tables and audit logs. */
export function TableSkeleton({
  label = "Loading records…",
  className,
  rows = 5,
  columns = 4,
}: TableSkeletonProps) {
  return (
    <SkeletonStatus label={label} className={className}>
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-soft">
        <div className="flex items-center gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
          {Array.from({ length: columns }).map((_, index) => (
            <Skeleton key={index} className="h-3.5 flex-1" />
          ))}
        </div>
        <ul className="divide-y divide-slate-100">
          {Array.from({ length: rows }).map((_, rowIndex) => (
            <li key={rowIndex} className="flex items-center gap-4 px-5 py-4">
              {Array.from({ length: columns }).map((_, columnIndex) => (
                <div key={columnIndex} className="flex-1 space-y-1.5">
                  <Skeleton
                    className={cn(
                      "h-4",
                      columnIndex === 0 ? "w-4/5" : "w-3/5",
                    )}
                  />
                  <Skeleton className="h-3 w-2/5" />
                </div>
              ))}
            </li>
          ))}
        </ul>
      </div>
    </SkeletonStatus>
  );
}

/** Detail-page placeholder for profiles, applications, and appointment views. */
export function DetailSkeleton({
  label = "Loading details…",
  className,
}: SkeletonBlockProps) {
  return (
    <SkeletonStatus label={label} className={className}>
      <div className="space-y-6">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card">
          <div className="flex items-start gap-4">
            <Skeleton className="size-16 shrink-0 rounded-2xl" />
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-7 w-1/2 min-w-40" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-2/3" />
            </div>
            <Skeleton className="h-7 w-20 rounded-full" />
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3"
              >
                <Skeleton className="h-3 w-20" />
                <Skeleton className="mt-2 h-4 w-3/4" />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="mt-4 h-24 w-full rounded-2xl" />
        </div>
      </div>
    </SkeletonStatus>
  );
}

/** Compact block placeholder for small panels such as clinical side cards. */
export function PanelSkeleton({
  label = "Loading…",
  className,
}: SkeletonBlockProps) {
  return (
    <SkeletonStatus label={label} className={className}>
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-5/6" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
    </SkeletonStatus>
  );
}
