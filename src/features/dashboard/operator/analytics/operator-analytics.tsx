"use client";

import { useCallback } from "react";
import { BarChart3, CalendarCheck2, Star, Wallet } from "lucide-react";

import { AsyncSection } from "@/components/shared/async-section";
import { StatGridSkeleton } from "@/components/shared/loading-skeletons";
import { fetchOperatorAnalytics } from "@/lib/api/analytics";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../../components/dashboard-page-header";
import { StatCard } from "../../components/stat-card";

/** Operator analytics from the MongoDB aggregation endpoint. */
export function OperatorAnalytics() {
  const authorized = useAuthorizedRequest();
  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) => fetchOperatorAnalytics(token, { signal })),
    [authorized],
  );
  const resource = useApiResource(loader);
  const data = resource.data;

  const bookingMonths = data?.appointments.byBookingMonth ?? [];
  const completedMonths = data?.appointments.byCompletedMonth ?? [];
  const maxBooking = Math.max(1, ...bookingMonths.map((month) => month.total));
  const maxCompleted = Math.max(
    1,
    ...completedMonths.map((month) => month.completed),
  );
  const totalBookings = bookingMonths.reduce(
    (sum, month) => sum + month.total,
    0,
  );

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Operator care"
        title="Analytics and earnings"
        description="Aggregated appointment volume, collected revenue, refunds, and approved patient ratings."
      />

      <AsyncSection
        status={resource.status}
        error={resource.error}
        loadingLabel="Calculating your analytics…"
        errorTitle="Analytics could not be loaded"
        onRetry={resource.reload}
        skeleton={<StatGridSkeleton label="Calculating your analytics…" />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Refreshing your analytics…"
      >
        {data ? (
          <div className="space-y-6">
            <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Net revenue"
                value={data.collections.net.display}
                hint="Collected minus refunds"
                icon={Wallet}
                tone="emerald"
              />
              <StatCard
                label="Gross collected"
                value={data.collections.gross.display}
                hint={`Online ${data.collections.onlinePaid.display} · Clinic ${data.collections.payAtClinicCollected.display}`}
                icon={BarChart3}
                tone="sky"
              />
              <StatCard
                label="Refunds"
                value={data.collections.refunds.display}
                hint="Processed refunds"
                icon={CalendarCheck2}
                tone="rose"
              />
              <StatCard
                label="Patient rating"
                value={
                  data.rating.averageRating !== null
                    ? `${data.rating.averageRating.toFixed(1)} / 5`
                    : "No rating yet"
                }
                hint={`${data.rating.reviewCount} approved review${
                  data.rating.reviewCount === 1 ? "" : "s"
                }`}
                icon={Star}
                tone="amber"
              />
            </dl>

            <div className="grid gap-4 lg:grid-cols-2">
              <section
                aria-labelledby="booking-volume-heading"
                className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2
                    id="booking-volume-heading"
                    className="font-heading text-lg font-bold text-slate-900"
                  >
                    Appointments by booking month
                  </h2>
                  <span className="text-xs font-semibold text-slate-500">
                    {totalBookings} total
                  </span>
                </div>
                {bookingMonths.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    No appointments have been booked yet.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {bookingMonths.map((month) => (
                      <li key={month.month}>
                        <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                          <span>{month.month}</span>
                          <span>{month.total}</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-2 rounded-full bg-emerald-500"
                            style={{
                              width: `${Math.round(
                                (month.total / maxBooking) * 100,
                              )}%`,
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section
                aria-labelledby="completed-volume-heading"
                className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
              >
                <h2
                  id="completed-volume-heading"
                  className="font-heading text-lg font-bold text-slate-900"
                >
                  Completed consultations
                </h2>
                {completedMonths.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    No consultations have been completed yet.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {completedMonths.map((month) => (
                      <li key={month.month}>
                        <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                          <span>{month.month}</span>
                          <span>{month.completed}</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-2 rounded-full bg-sky-500"
                            style={{
                              width: `${Math.round(
                                (month.completed / maxCompleted) * 100,
                              )}%`,
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <p className="text-xs leading-relaxed text-slate-500">
              Rating eligibility: {data.rating.eligibility}. Aggregation
              generated {formatDateTime(data.generatedAt)} in {data.timezone}.
            </p>
          </div>
        ) : null}
      </AsyncSection>
    </div>
  );
}
