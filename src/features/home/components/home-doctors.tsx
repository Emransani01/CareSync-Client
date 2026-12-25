"use client";

import { useCallback } from "react";
import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";

import { AsyncSection } from "@/components/shared/async-section";
import { CardGridSkeleton } from "@/components/shared/loading-skeletons";
import { OperatorCard } from "@/components/shared/operator-card";
import { ButtonLink } from "@/components/ui/button";
import {
  fetchFeaturedOperators,
  fetchTopRatedOperators,
} from "@/lib/api/reviews";
import { useApiResource } from "@/lib/hooks/use-api-resource";

/**
 * Live homepage specialist preview: featured verified doctors plus a top-rated
 * ranking. Both come from the public review/discovery endpoints.
 */
export function HomeDoctors() {
  const loader = useCallback(async (signal: AbortSignal) => {
    const [featured, topRated] = await Promise.all([
      fetchFeaturedOperators({ limit: 4 }, { signal }),
      fetchTopRatedOperators({ limit: 3 }, { signal }),
    ]);
    return { featured, topRated: topRated.items };
  }, []);
  const resource = useApiResource(loader);

  const featured = resource.data?.featured ?? [];
  const topRated = resource.data?.topRated ?? [];

  return (
    <AsyncSection
      status={resource.status}
      error={resource.error}
      isEmpty={featured.length === 0 && topRated.length === 0}
      loadingLabel="Loading specialists…"
      errorTitle="Specialists could not be loaded"
      emptyTitle="No verified specialists are listed yet"
      emptyDescription="Verified specialist profiles will appear here once they are available in the directory."
      onRetry={resource.reload}
      skeleton={
        <CardGridSkeleton label="Loading specialists…" count={4} />
      }
      isRefreshing={resource.isRefreshing}
      refreshingLabel="Refreshing specialists…"
    >
      {featured.length > 0 ? (
        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {featured.map((item) => (
            <li key={item.operatorId} className="h-full">
              <OperatorCard operator={item.operator} rating={item.rating} />
            </li>
          ))}
        </ul>
      ) : null}

      {topRated.length > 0 ? (
        <div className="mt-10 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6">
          <h3 className="font-heading text-lg font-bold text-slate-900">
            Top-rated specialists
          </h3>
          <ol className="mt-4 divide-y divide-slate-100">
            {topRated.map((item, index) => (
              <li
                key={item.operatorId}
                className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-bold text-emerald-700 ring-1 ring-emerald-600/10"
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/doctors/${item.operatorId}`}
                    className="font-semibold text-slate-900 underline-offset-4 hover:text-emerald-700 hover:underline"
                  >
                    {item.operator.name}
                  </Link>
                  {item.operator.professionalTitle ? (
                    <p className="text-xs text-slate-500">
                      {item.operator.professionalTitle}
                    </p>
                  ) : null}
                  <p className="text-xs text-slate-600">
                    {item.operator.specialties.length > 0
                      ? item.operator.specialties
                          .map((specialty) => specialty.name)
                          .join(" · ")
                      : item.operator.department?.name ?? "General practice"}
                    {" · "}
                    {item.operator.directoryRecordType === "demo"
                      ? "Illustrative demo"
                      : "Real doctor listing"}
                  </p>
                </div>
                {item.rating.averageRating !== null ? (
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-slate-700">
                    <Star
                      aria-hidden="true"
                      className="size-4 fill-amber-400 text-amber-400"
                    />
                    {item.rating.averageRating.toFixed(1)}
                    <span className="text-xs font-normal text-slate-500">
                      ({item.rating.reviewCount})
                    </span>
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <div className="mt-8 text-center">
        <ButtonLink href="/doctors" variant="outline">
          Browse all specialists
          <ArrowRight aria-hidden="true" />
        </ButtonLink>
      </div>
    </AsyncSection>
  );
}
