"use client";

import { useCallback } from "react";
import {
  Activity,
  BarChart3,
  CalendarClock,
  UsersRound,
  Wallet,
} from "lucide-react";

import { AsyncSection } from "@/components/shared/async-section";
import { StatGridSkeleton } from "@/components/shared/loading-skeletons";
import { ButtonLink } from "@/components/ui/button";
import { fetchAdminAnalytics } from "@/lib/api/analytics";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../../components/dashboard-page-header";
import { StatCard } from "../../components/stat-card";

/**
 * Platform-wide analytics from GET /admin/analytics. `compact` is used by the
 * admin overview; the full page adds breakdowns and top specialties.
 */
export function AdminAnalytics({ compact = false }: { compact?: boolean }) {
  const authorized = useAuthorizedRequest();
  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) => fetchAdminAnalytics(token, { signal })),
    [authorized],
  );
  const resource = useApiResource(loader);
  const data = resource.data;
  const maxDepartment = Math.max(
    1,
    ...(data?.topDepartments.map((item) => item.totalAppointments) ?? []),
  );

  return (
    <div className="space-y-6">
      {compact ? null : (
        <DashboardPageHeader
          eyebrow="Admin platform"
          title="Global analytics"
          description="Platform revenue, accounts, active appointments, and specialty volume aggregated from MongoDB."
        />
      )}

      <AsyncSection
        status={resource.status}
        error={resource.error}
        loadingLabel="Calculating platform analytics…"
        errorTitle="Platform analytics could not be loaded"
        onRetry={resource.reload}
        skeleton={
          <StatGridSkeleton label="Calculating platform analytics…" />
        }
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Refreshing platform analytics…"
      >
        {data ? (
          <div className="space-y-6">
            <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Net revenue"
                value={data.revenue.net.display}
                hint="Collected minus refunds"
                icon={Wallet}
                tone="emerald"
              />
              <StatCard
                label="Total users"
                value={String(data.users.total)}
                hint={`${data.users.active} active · ${data.users.suspended} suspended`}
                icon={UsersRound}
                tone="sky"
              />
              <StatCard
                label="Active appointments"
                value={String(data.appointments.active.total)}
                hint={`${data.appointments.active.byStatus.pending} pending · ${data.appointments.active.byStatus.confirmed} confirmed · ${data.appointments.active.byStatus.in_progress} in progress`}
                icon={CalendarClock}
                tone="amber"
              />
              <StatCard
                label="Gross collected"
                value={data.revenue.gross.display}
                hint={`Refunds ${data.revenue.refunds.display}`}
                icon={BarChart3}
                tone="slate"
              />
            </dl>

            {compact ? (
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/dashboard/admin/analytics">
                  Full analytics
                </ButtonLink>
                <ButtonLink
                  href="/dashboard/admin/operators"
                  variant="outline"
                >
                  Doctor management
                </ButtonLink>
                <ButtonLink
                  href="/dashboard/admin/transactions"
                  variant="outline"
                >
                  Transactions
                </ButtonLink>
              </div>
            ) : (
              <>
                <div className="grid gap-4 lg:grid-cols-2">
                  <section
                    aria-labelledby="revenue-breakdown-heading"
                    className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
                  >
                    <h2
                      id="revenue-breakdown-heading"
                      className="font-heading text-lg font-bold text-slate-900"
                    >
                      Revenue breakdown
                    </h2>
                    <dl className="mt-4 grid gap-2 text-sm">
                      {[
                        ["Gross collected", data.revenue.gross.display],
                        ["Online paid", data.revenue.onlinePaid.display],
                        ["Pay at clinic", data.revenue.payAtClinicCollected.display],
                        ["Refunds", data.revenue.refunds.display],
                        ["Net", data.revenue.net.display],
                      ].map(([label, value]) => (
                        <div
                          key={label}
                          className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2"
                        >
                          <dt className="text-slate-600">{label}</dt>
                          <dd className="font-semibold text-slate-900">
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>

                  <section
                    aria-labelledby="role-breakdown-heading"
                    className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
                  >
                    <h2
                      id="role-breakdown-heading"
                      className="font-heading text-lg font-bold text-slate-900"
                    >
                      Accounts by role
                    </h2>
                    <ul className="mt-4 grid gap-2 text-sm">
                      {(
                        [
                          ["Patients", data.users.byRole.patient],
                          ["Operators", data.users.byRole.operator],
                          ["Admins", data.users.byRole.admin],
                        ] as const
                      ).map(([label, count]) => (
                        <li
                          key={label}
                          className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2"
                        >
                          <span className="text-slate-600">{label}</span>
                          <span className="font-semibold text-slate-900">
                            {count}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                      <Activity aria-hidden="true" className="size-3.5" />
                      {data.users.active} active · {data.users.suspended}{" "}
                      suspended
                    </p>
                  </section>
                </div>

                <section
                  aria-labelledby="top-departments-heading"
                  className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
                >
                  <h2
                    id="top-departments-heading"
                    className="font-heading text-lg font-bold text-slate-900"
                  >
                    Top specialties
                  </h2>
                  {data.topDepartments.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-500">
                      No department activity yet.
                    </p>
                  ) : (
                    <ul className="mt-4 space-y-3">
                      {data.topDepartments.map((department) => (
                        <li key={department.departmentId}>
                          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                            <span>
                              {department.name ?? "Unknown department"}
                            </span>
                            <span>{department.totalAppointments}</span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-2 rounded-full bg-emerald-500"
                              style={{
                                width: `${Math.round(
                                  (department.totalAppointments /
                                    maxDepartment) *
                                    100,
                                )}%`,
                              }}
                            />
                          </div>
                          <p className="mt-0.5 text-[0.7rem] text-slate-500">
                            {department.completedAppointments} completed ·{" "}
                            {department.activeAppointments} active ·{" "}
                            {department.cancelledAppointments} cancelled
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <p className="text-xs text-slate-500">
                  Generated {formatDateTime(data.generatedAt)} in{" "}
                  {data.timezone}.
                </p>
              </>
            )}
          </div>
        ) : null}
      </AsyncSection>
    </div>
  );
}
