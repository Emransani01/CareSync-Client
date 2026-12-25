"use client";

import { useCallback } from "react";
import Link from "next/link";
import { ArrowRight, Stethoscope } from "lucide-react";

import { AsyncSection } from "@/components/shared/async-section";
import { CardGridSkeleton } from "@/components/shared/loading-skeletons";
import { fetchDepartments } from "@/lib/api/discovery";
import { useApiResource } from "@/lib/hooks/use-api-resource";

/** Live department preview from GET /departments. */
export function HomeDepartments() {
  const loader = useCallback(
    (signal: AbortSignal) =>
      fetchDepartments({ page: 1, limit: 6 }, { signal }),
    [],
  );
  const resource = useApiResource(loader);

  return (
    <AsyncSection
      status={resource.status}
      error={resource.error}
      isEmpty={resource.data?.items.length === 0}
      loadingLabel="Loading departments…"
      errorTitle="Departments could not be loaded"
      emptyTitle="No departments are listed yet"
      emptyDescription="Medical departments will appear here once they are added to the directory."
      onRetry={resource.reload}
      skeleton={<CardGridSkeleton label="Loading departments…" count={6} />}
      isRefreshing={resource.isRefreshing}
      refreshingLabel="Refreshing departments…"
    >
      {resource.data ? (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {resource.data.items.map((department) => (
            <li key={department.id} className="h-full">
              <article className="group flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-card sm:p-7">
                <span className="inline-flex size-13 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10 transition-transform duration-300 group-hover:scale-105">
                  <Stethoscope aria-hidden="true" className="size-6" />
                </span>
                <h3 className="mt-5 font-heading text-xl font-bold text-slate-900">
                  {department.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {department.description ??
                    "Specialist consultation and coordinated care in this department."}
                </p>
                <div className="mt-auto border-t border-slate-100 pt-4">
                  <Link
                    href={`/doctors?departmentId=${department.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-emerald-700 transition-colors hover:text-emerald-800 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
                  >
                    Find a specialist
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : null}
    </AsyncSection>
  );
}
