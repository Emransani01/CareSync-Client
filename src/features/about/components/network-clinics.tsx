"use client";

import { useCallback } from "react";
import { MapPin } from "lucide-react";

import { AsyncSection } from "@/components/shared/async-section";
import { CardGridSkeleton } from "@/components/shared/loading-skeletons";
import { Badge } from "@/components/ui/badge";
import { fetchClinics } from "@/lib/api/discovery";
import { useApiResource } from "@/lib/hooks/use-api-resource";

/**
 * Verified clinics from the live CareSync directory. These are real records,
 * not invented partner names; an empty directory shows an honest empty state.
 */
export function NetworkClinics() {
  const loader = useCallback(
    (signal: AbortSignal) =>
      fetchClinics({ page: 1, limit: 6 }, { signal }),
    [],
  );
  const resource = useApiResource(loader);

  return (
    <AsyncSection
      status={resource.status}
      error={resource.error}
      isEmpty={resource.data?.items.length === 0}
      loadingLabel="Loading network clinics…"
      errorTitle="Network clinics could not be loaded"
      emptyTitle="No verified clinics are listed yet"
      emptyDescription="Verified CareSync clinics will appear here once they are added to the directory."
      onRetry={resource.reload}
      skeleton={<CardGridSkeleton label="Loading network clinics…" count={6} />}
      isRefreshing={resource.isRefreshing}
      refreshingLabel="Refreshing network clinics…"
    >
      {resource.data ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resource.data.items.map((clinic) => (
            <li
              key={clinic.id}
              className="flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
            >
              <h3 className="font-heading text-lg font-bold text-slate-900">
                {clinic.name}
              </h3>
              <p className="mt-1 flex items-start gap-1 text-xs text-slate-500">
                <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                {clinic.address}, {clinic.city}
              </p>
              {clinic.departments.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {clinic.departments.slice(0, 4).map((department) => (
                    <Badge key={department.id} variant="outline">
                      {department.name}
                    </Badge>
                  ))}
                </div>
              ) : null}
              {clinic.amenities.length > 0 ? (
                <p className="mt-auto pt-4 text-xs text-slate-500">
                  {clinic.amenities.slice(0, 3).join(" · ")}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </AsyncSection>
  );
}
