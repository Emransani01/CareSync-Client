"use client";

import { useCallback, useState } from "react";

import { AsyncSection } from "@/components/shared/async-section";
import { ListSkeleton } from "@/components/shared/loading-skeletons";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import type { AppointmentStatus } from "@/lib/api/appointments";
import { cn } from "@/lib/utils";
import { DashboardPageHeader } from "../components/dashboard-page-header";
import { DashboardPagination } from "../components/dashboard-pagination";
import { PatientAppointmentCard } from "./appointment-card";
import { loadAppointmentsWithOperators } from "./patient-data";

const TABS: ReadonlyArray<{ label: string; value: "all" | AppointmentStatus }> =
  [
    { label: "All", value: "all" },
    { label: "Pending", value: "pending" },
    { label: "Confirmed", value: "confirmed" },
    { label: "Completed", value: "completed" },
    { label: "Cancelled", value: "cancelled" },
  ];

/** Patient appointment list with status filters and Server pagination. */
export function PatientAppointments() {
  const authorized = useAuthorizedRequest();
  const [status, setStatus] = useState<"all" | AppointmentStatus>("all");
  const [page, setPage] = useState(1);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        loadAppointmentsWithOperators(
          {
            ...(status !== "all" ? { status } : {}),
            page,
            limit: 10,
            sort: "desc",
          },
          token,
          signal,
        ),
      ),
    [authorized, status, page],
  );
  const resource = useApiResource(loader);

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Patient care"
        title="My appointments"
        description="Every CareSync visit with its live status. Open an appointment for full details, payment records, and cancellation."
      />

      <div
        role="group"
        aria-label="Filter appointments by status"
        className="flex flex-wrap gap-2"
      >
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={status === tab.value}
            onClick={() => {
              setStatus(tab.value);
              setPage(1);
            }}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none",
              status === tab.value
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-700",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <AsyncSection
        status={resource.status}
        error={resource.error}
        isEmpty={resource.data?.items.length === 0}
        loadingLabel="Loading your appointments…"
        errorTitle="Appointments could not be loaded"
        emptyTitle="No appointments in this view"
        emptyDescription="Try another status filter or book a consultation with a verified specialist."
        onRetry={resource.reload}
        skeleton={<ListSkeleton label="Loading your appointments…" />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Updating appointments…"
      >
        {resource.data ? (
          <>
            <ul className="grid gap-4 xl:grid-cols-2">
              {resource.data.items.map((entry) => (
                <li key={entry.appointment.id}>
                  <PatientAppointmentCard entry={entry} />
                </li>
              ))}
            </ul>
            <DashboardPagination
              page={resource.data.pagination.page}
              totalPages={resource.data.pagination.totalPages}
              totalItems={resource.data.pagination.totalItems}
              hasNextPage={resource.data.pagination.hasNextPage}
              hasPreviousPage={resource.data.pagination.hasPreviousPage}
              onChange={setPage}
              label="Appointment pages"
              loading={resource.isRefreshing}
            />
          </>
        ) : null}
      </AsyncSection>
    </div>
  );
}
