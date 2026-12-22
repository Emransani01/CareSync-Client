"use client";

import { useCallback } from "react";
import { CalendarDays, Star, UsersRound, Wallet } from "lucide-react";

import { AsyncSection } from "@/components/shared/async-section";
import { ButtonLink } from "@/components/ui/button";
import { fetchOperatorAnalytics } from "@/lib/api/analytics";
import { getOperatorQueue } from "@/lib/api/appointments";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { isoToDhakaDateTime } from "@/lib/scheduling/dhaka-time";
import { DashboardPageHeader } from "../components/dashboard-page-header";
import { StatCard } from "../components/stat-card";
import { AppointmentStatusBadge } from "../patient/appointment-status-badge";

/** Operator overview: today's queue plus aggregated earnings/rating. */
export function OperatorOverview() {
  const authorized = useAuthorizedRequest();
  const today = isoToDhakaDateTime(new Date().toISOString()).date;

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized(async (token) => {
        const [queue, analytics] = await Promise.all([
          getOperatorQueue(today, token, { signal }),
          fetchOperatorAnalytics(token, { signal }),
        ]);
        return { queue, analytics };
      }),
    [authorized, today],
  );
  const resource = useApiResource(loader);
  const data = resource.data;

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Operator care"
        title="Today at a glance"
        description="Your live consultation queue alongside collected revenue and approved patient ratings."
        actions={
          <ButtonLink
            href="/dashboard/operator/schedule"
            variant="outline"
          >
            Manage schedule
          </ButtonLink>
        }
      />

      <AsyncSection
        status={resource.status}
        error={resource.error}
        loadingLabel="Loading your operator overview…"
        errorTitle="Operator overview could not be loaded"
        onRetry={resource.reload}
      >
        {data ? (
          <div className="space-y-6">
            <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Today's queue"
                value={String(data.queue.totalItems)}
                hint={today}
                icon={UsersRound}
                tone="emerald"
              />
              <StatCard
                label="Net revenue"
                value={data.analytics.collections.net.display}
                hint="Collected minus refunds"
                icon={Wallet}
                tone="sky"
              />
              <StatCard
                label="Patient rating"
                value={
                  data.analytics.rating.averageRating !== null
                    ? `${data.analytics.rating.averageRating.toFixed(1)} / 5`
                    : "No rating yet"
                }
                hint={`${data.analytics.rating.reviewCount} approved reviews`}
                icon={Star}
                tone="amber"
              />
              <StatCard
                label="Completed months"
                value={String(
                  data.analytics.appointments.byCompletedMonth.length,
                )}
                hint="Months with completed consultations"
                icon={CalendarDays}
                tone="slate"
              />
            </dl>

            <section aria-labelledby="next-in-queue-heading">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="next-in-queue-heading"
                  className="font-heading text-lg font-bold text-slate-900"
                >
                  Next in queue
                </h2>
                <ButtonLink
                  href="/dashboard/operator/queue"
                  variant="outline"
                  size="sm"
                >
                  Open queue
                </ButtonLink>
              </div>
              {data.queue.items.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-6 text-sm text-slate-500">
                  No patients are queued for {today}.
                </p>
              ) : (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {data.queue.items.slice(0, 3).map((item) => (
                    <li
                      key={item.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="font-semibold text-slate-900">
                          #{item.queuePosition} · {item.startsAtDhaka}
                        </p>
                        <AppointmentStatusBadge status={item.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Patient {item.patientId.slice(-8)} ·{" "}
                        {item.mode === "online" ? "Online" : "In person"} ·{" "}
                        {item.consultationFee.display}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/dashboard/operator/analytics">
                Full analytics
              </ButtonLink>
              <ButtonLink href="/dashboard/operator/schedule" variant="outline">
                Schedule and slots
              </ButtonLink>
              <ButtonLink href="/profile" variant="outline">
                Profile settings
              </ButtonLink>
            </div>
          </div>
        ) : null}
      </AsyncSection>
    </div>
  );
}
