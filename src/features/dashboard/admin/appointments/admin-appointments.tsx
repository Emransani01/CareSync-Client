"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { CalendarDays, Search, X } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { ListSkeleton } from "@/components/shared/loading-skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  APPOINTMENT_STATUSES,
  getAdminAppointment,
  listAdminAppointments,
  type AppointmentDto,
  type AppointmentStatus,
} from "@/lib/api/appointments";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../../components/dashboard-page-header";
import { DashboardPagination } from "../../components/dashboard-pagination";
import { AppointmentStatusBadge } from "../../patient/appointment-status-badge";

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

interface AppointmentFilters {
  status: "all" | AppointmentStatus;
  patientId: string;
  operatorId: string;
  date: string;
}

const EMPTY_FILTERS: AppointmentFilters = {
  status: "all",
  patientId: "",
  operatorId: "",
  date: "",
};

/**
 * Read-only admin appointment oversight with strict Server-validated identity
 * filters, Dhaka calendar-date filtering, pagination, and audited detail views.
 */
export function AdminAppointments() {
  const authorized = useAuthorizedRequest();
  const [draft, setDraft] = useState<AppointmentFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<AppointmentFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AppointmentDto | null>(null);
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const detailLoadingRef = useRef(false);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listAdminAppointments(
          {
            ...(applied.status !== "all" ? { status: applied.status } : {}),
            ...(applied.patientId ? { patientId: applied.patientId } : {}),
            ...(applied.operatorId ? { operatorId: applied.operatorId } : {}),
            ...(applied.date ? { date: applied.date } : {}),
            page,
            limit: 10,
            sort: "desc",
          },
          token,
          { signal },
        ),
      ),
    [authorized, applied, page],
  );
  const resource = useApiResource(loader);

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const patientId = draft.patientId.trim();
    const operatorId = draft.operatorId.trim();
    if (patientId && !OBJECT_ID_PATTERN.test(patientId)) {
      toast.error("Patient ID must be a 24-character hex identifier.");
      return;
    }
    if (operatorId && !OBJECT_ID_PATTERN.test(operatorId)) {
      toast.error("Operator ID must be a 24-character hex identifier.");
      return;
    }
    setApplied({
      status: draft.status,
      patientId,
      operatorId,
      date: draft.date,
    });
    setPage(1);
  };

  const resetFilters = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };

  const openDetail = async (appointmentId: string) => {
    if (detailLoadingRef.current) {
      return;
    }
    detailLoadingRef.current = true;
    setDetailLoadingId(appointmentId);
    setDetailError(null);
    try {
      const appointment = await authorized((token) =>
        getAdminAppointment(appointmentId, token),
      );
      setSelected(appointment);
    } catch (error) {
      const message = errorMessageFor(error);
      setDetailError(message);
      toast.error("Appointment details could not be loaded", {
        description: message,
      });
    } finally {
      detailLoadingRef.current = false;
      setDetailLoadingId(null);
    }
  };

  const activeFilterCount =
    (applied.status !== "all" ? 1 : 0) +
    (applied.patientId ? 1 : 0) +
    (applied.operatorId ? 1 : 0) +
    (applied.date ? 1 : 0);

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Admin platform"
        title="Appointment oversight"
        description="Inspect appointments across every patient, operator, clinic, and department. This view is read-only; each detail view is audit-logged."
      />

      <form
        onSubmit={applyFilters}
        className="grid gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
      >
        <div className="space-y-1.5">
          <Label htmlFor="appointment-admin-status">Status</Label>
          <Select
            id="appointment-admin-status"
            value={draft.status}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                status: event.target.value as "all" | AppointmentStatus,
              }))
            }
          >
            <option value="all">All statuses</option>
            {APPOINTMENT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {value.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="appointment-admin-date">Date (Dhaka)</Label>
          <Input
            id="appointment-admin-date"
            type="date"
            value={draft.date}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                date: event.target.value,
              }))
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="appointment-admin-patient">Patient ID</Label>
          <Input
            id="appointment-admin-patient"
            value={draft.patientId}
            placeholder="24-character ID"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                patientId: event.target.value,
              }))
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="appointment-admin-operator">Operator ID</Label>
          <Input
            id="appointment-admin-operator"
            value={draft.operatorId}
            placeholder="24-character ID"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                operatorId: event.target.value,
              }))
            }
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm">
            <Search aria-hidden="true" />
            Apply filters
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={resetFilters}
            disabled={activeFilterCount === 0 && !draft.patientId && !draft.operatorId && !draft.date && draft.status === "all"}
          >
            Reset
          </Button>
        </div>
      </form>

      <p className="text-xs text-slate-500">
        {resource.data
          ? `${resource.data.pagination.totalItems} matching appointment${
              resource.data.pagination.totalItems === 1 ? "" : "s"
            }${activeFilterCount > 0 ? ` across ${activeFilterCount} active filter${activeFilterCount === 1 ? "" : "s"}` : ""}.`
          : "Filter by status, Dhaka date, or exact patient/operator IDs."}
      </p>

      {detailError ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          {detailError}
        </div>
      ) : null}

      {selected ? (
        <section
          aria-labelledby="admin-appointment-detail-heading"
          className="rounded-3xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-soft sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white text-emerald-700 ring-1 ring-emerald-600/10">
                <CalendarDays aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2
                  id="admin-appointment-detail-heading"
                  className="font-heading text-lg font-bold text-slate-900"
                >
                  Appointment details
                </h2>
                <p className="text-xs text-slate-500">
                  Selected appointment {selected.id}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <AppointmentStatusBadge status={selected.status} />
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                aria-label="Close appointment details"
                onClick={() => {
                  setSelected(null);
                  setDetailError(null);
                }}
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          </div>

          <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Date & time", selected.startsAtDhaka],
              ["Ends", selected.endsAtDhaka],
              [
                "Mode",
                selected.mode === "online" ? "Online" : "In person",
              ],
              [
                "Booking type",
                selected.bookingType === "online"
                  ? "Online payment"
                  : "Pay at clinic",
              ],
              ["Consultation fee", selected.consultationFee.display],
              ["Attendance", selected.attendance.replaceAll("_", " ")],
              ["Patient ID", selected.patientId],
              ["Operator ID", selected.operatorId],
              ["Clinic ID", selected.clinicId],
              ["Department ID", selected.departmentId],
              ["Slot ID", selected.slotId],
              ["Appointment ID", selected.id],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-100 bg-white px-3 py-2.5"
              >
                <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                  {label}
                </dt>
                <dd className="mt-1 font-mono break-all text-slate-800">
                  {value}
                </dd>
              </div>
            ))}
            {selected.holdExpiresAt ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2.5">
                <dt className="text-[0.65rem] font-semibold tracking-wide text-amber-700 uppercase">
                  Hold expires
                </dt>
                <dd className="mt-1 text-amber-900">
                  {formatDateTime(selected.holdExpiresAt)}
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Booked", selected.createdAt],
              ["Confirmed", selected.confirmedAt],
              ["Started", selected.startedAt],
              ["Completed", selected.completedAt],
              ["Cancelled", selected.cancelledAt],
            ]
              .filter(([, value]) => value !== undefined)
              .map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white px-3 py-2"
                >
                  <span className="font-semibold text-slate-500">{label}</span>
                  <span className="text-slate-700">
                    {formatDateTime(value as string)}
                  </span>
                </div>
              ))}
          </div>
          {selected.cancellationReason ? (
            <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              Cancellation reason: {selected.cancellationReason}
            </p>
          ) : null}
        </section>
      ) : null}

      <AsyncSection
        status={resource.status}
        error={resource.error}
        isEmpty={resource.data?.items.length === 0}
        loadingLabel="Loading appointments..."
        errorTitle="Appointments could not be loaded"
        emptyTitle="No appointments match these filters"
        emptyDescription="Adjust the status, date, patient ID, or operator ID."
        onRetry={resource.reload}
        skeleton={<ListSkeleton label="Loading appointments..." count={4} />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Updating appointments…"
      >
        {resource.data ? (
          <>
            <ul className="grid gap-3">
              {resource.data.items.map((appointment) => {
                const loadingDetail = detailLoadingId === appointment.id;
                return (
                  <li key={appointment.id}>
                    <article className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
                            <CalendarDays
                              aria-hidden="true"
                              className="size-5"
                            />
                          </span>
                          <div>
                            <p className="font-heading text-base font-bold text-slate-900">
                              {appointment.startsAtDhaka}
                            </p>
                            <p className="text-xs text-slate-500">
                              {appointment.consultationFee.display} ·{" "}
                              {appointment.mode === "online"
                                ? "Online"
                                : "In person"}{" "}
                              ·{" "}
                              {appointment.bookingType === "online"
                                ? "Online payment"
                                : "Pay at clinic"}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <AppointmentStatusBadge
                            status={appointment.status}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={detailLoadingId !== null}
                            loading={loadingDetail}
                            onClick={() => void openDetail(appointment.id)}
                          >
                            {loadingDetail ? "Loading..." : "View details"}
                          </Button>
                        </div>
                      </div>

                      <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <dt className="font-semibold text-slate-500">
                            Patient
                          </dt>
                          <dd className="font-mono break-all text-slate-700">
                            {appointment.patientId}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-slate-500">
                            Operator
                          </dt>
                          <dd className="font-mono break-all text-slate-700">
                            {appointment.operatorId}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-slate-500">
                            Clinic
                          </dt>
                          <dd className="font-mono break-all text-slate-700">
                            {appointment.clinicId}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-slate-500">
                            Department
                          </dt>
                          <dd className="font-mono break-all text-slate-700">
                            {appointment.departmentId}
                          </dd>
                        </div>
                      </dl>
                    </article>
                  </li>
                );
              })}
            </ul>
            <DashboardPagination
              page={resource.data.pagination.page}
              totalPages={resource.data.pagination.totalPages}
              totalItems={resource.data.pagination.totalItems}
              hasNextPage={resource.data.pagination.hasNextPage}
              hasPreviousPage={resource.data.pagination.hasPreviousPage}
              onChange={setPage}
              label="Admin appointment pages"
              loading={resource.isRefreshing}
            />
          </>
        ) : null}
      </AsyncSection>
    </div>
  );
}
