"use client";

import { useCallback } from "react";
import { CalendarCheck2, CalendarDays, Clock, XCircle } from "lucide-react";

import { AsyncSection } from "@/components/shared/async-section";
import { StatGridSkeleton } from "@/components/shared/loading-skeletons";
import { ButtonLink } from "@/components/ui/button";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../components/dashboard-page-header";
import { StatCard } from "../components/stat-card";
import { PatientAppointmentCard } from "./appointment-card";
import { loadAppointmentsWithOperators } from "./patient-data";

const ACTIVE_STATUSES = new Set(["pending", "confirmed", "in_progress"]);

/** Patient care summary built entirely from the authenticated patient's data. */
export function PatientOverview() {
  const authorized = useAuthorizedRequest();
  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        loadAppointmentsWithOperators(
          { page: 1, limit: 50, sort: "asc" },
          token,
          signal,
        ),
      ),
    [authorized],
  );
  const resource = useApiResource(loader);

  const entries = resource.data?.items ?? [];
  const upcoming = entries
    .filter((entry) => ACTIVE_STATUSES.has(entry.appointment.status))
    .sort((left, right) =>
      left.appointment.startsAt.localeCompare(right.appointment.startsAt),
    );
  const completed = entries.filter(
    (entry) => entry.appointment.status === "completed",
  );
  const cancelled = entries.filter(
    (entry) => entry.appointment.status === "cancelled",
  );
  const nextAppointment = upcoming[0];

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Patient care"
        title="Your care overview"
        description="Upcoming visits, completed consultations, and the fastest routes to your records and payments."
        actions={
          <ButtonLink href="/dashboard/patient/appointments" variant="outline">
            All appointments
          </ButtonLink>
        }
      />

      <AsyncSection
        status={resource.status}
        error={resource.error}
        loadingLabel="Loading your care summary…"
        errorTitle="Your care summary could not be loaded"
        onRetry={resource.reload}
        skeleton={<StatGridSkeleton label="Loading your care summary…" />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Refreshing your care summary…"
      >
        <div className="space-y-6">
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Upcoming"
              value={String(upcoming.length)}
              hint="Pending, confirmed, or in progress"
              icon={CalendarDays}
              tone="emerald"
            />
            <StatCard
              label="Completed"
              value={String(completed.length)}
              hint="Finished consultations"
              icon={CalendarCheck2}
              tone="sky"
            />
            <StatCard
              label="Cancelled"
              value={String(cancelled.length)}
              hint="Cancelled appointments"
              icon={XCircle}
              tone="rose"
            />
            <StatCard
              label="Total appointments"
              value={String(resource.data?.pagination.totalItems ?? 0)}
              hint="Across your CareSync account"
              icon={Clock}
              tone="slate"
            />
          </dl>

          <section aria-labelledby="next-appointment-heading">
            <h2
              id="next-appointment-heading"
              className="font-heading text-lg font-bold text-slate-900"
            >
              Next appointment
            </h2>
            {nextAppointment ? (
              <div className="mt-3">
                <PatientAppointmentCard entry={nextAppointment} />
              </div>
            ) : (
              <p className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-6 text-sm text-slate-500">
                You have no upcoming appointments. Browse verified specialists
                to find care.
              </p>
            )}
          </section>

          <section aria-labelledby="upcoming-list-heading">
            <h2
              id="upcoming-list-heading"
              className="font-heading text-lg font-bold text-slate-900"
            >
              Upcoming visits
            </h2>
            {upcoming.length > 0 ? (
              <ul className="mt-3 grid gap-4 xl:grid-cols-2">
                {upcoming.slice(0, 4).map((entry) => (
                  <li key={entry.appointment.id}>
                    <PatientAppointmentCard entry={entry} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                No upcoming visits are scheduled.
              </p>
            )}
          </section>

          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/doctors">Find a specialist</ButtonLink>
            <ButtonLink href="/dashboard/patient/payments" variant="outline">
              Payment history
            </ButtonLink>
            <ButtonLink href="/profile" variant="outline">
              Profile settings
            </ButtonLink>
          </div>
        </div>
      </AsyncSection>
    </div>
  );
}
