"use client";

import { useCallback, useRef, useState } from "react";
import {
  CheckCircle2,
  Play,
  RefreshCw,
  UserCheck,
  UserX,
} from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  completeOperatorAppointment,
  getOperatorQueue,
  markOperatorAppointmentAttendance,
  startOperatorAppointment,
  type AppointmentStatus,
} from "@/lib/api/appointments";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { isoToDhakaDateTime } from "@/lib/scheduling/dhaka-time";
import { DashboardPageHeader } from "../../components/dashboard-page-header";
import { AppointmentStatusBadge } from "../../patient/appointment-status-badge";
import { ClinicalRecordsPanel } from "./clinical-records-panel";
import { ConsultationNotePanel } from "./consultation-note-panel";
import { PrescriptionPanel } from "./prescription-panel";

function ProgressSteps({ status }: { status: AppointmentStatus }) {
  if (status === "cancelled") {
    return (
      <Badge variant="outline" className="border-rose-600/20 bg-rose-50 text-rose-800">
        Cancelled
      </Badge>
    );
  }
  const activeIndex =
    status === "completed" ? 2 : status === "in_progress" ? 1 : 0;
  const steps = ["Pending", "In progress", "Completed"] as const;
  return (
    <ol
      aria-label="Appointment progress"
      className="flex flex-wrap items-center gap-1.5 text-xs"
    >
      {steps.map((label, index) => (
        <li
          key={label}
          aria-current={index === activeIndex ? "step" : undefined}
          className={
            index <= activeIndex
              ? "rounded-full bg-emerald-600 px-2.5 py-1 font-semibold text-white"
              : "rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-500"
          }
        >
          {index + 1}. {label}
        </li>
      ))}
    </ol>
  );
}

/** Operator patient queue with attendance, progress, and consultation records. */
export function OperatorQueue() {
  const authorized = useAuthorizedRequest();
  const [date, setDate] = useState(
    () => isoToDhakaDateTime(new Date().toISOString()).date,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const busyRef = useRef(false);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) => getOperatorQueue(date, token, { signal })),
    [authorized, date],
  );
  const queue = useApiResource(loader);

  const items = queue.data?.items ?? [];
  const selected =
    items.find((item) => item.id === selectedId) ?? items[0] ?? null;

  const runAction = async (
    appointmentId: string,
    operation: (accessToken: string) => Promise<unknown>,
    successMessage: string,
  ) => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusyId(appointmentId);
    try {
      await authorized(operation);
      toast.success(successMessage);
      queue.reload();
    } catch (caught) {
      toast.error("Queue action failed", {
        description: errorMessageFor(caught),
      });
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Operator care"
        title="Patient queue"
        description="Today's scheduled patients with attendance, consultation progress, history, prescriptions, and notes."
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={queue.reload}
            loading={queue.isLoading}
          >
            <RefreshCw aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap items-end gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft">
        <div className="space-y-1.5">
          <Label htmlFor="queue-date">Queue date (Asia/Dhaka)</Label>
          <Input
            id="queue-date"
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setSelectedId(null);
            }}
            className="w-48"
          />
        </div>
        <p className="pb-2 text-xs text-slate-500">
          {queue.data
            ? `${queue.data.totalItems} appointment${
                queue.data.totalItems === 1 ? "" : "s"
              } in this queue`
            : "Choose a date to view the queue."}
        </p>
      </div>

      <AsyncSection
        status={queue.status}
        error={queue.error}
        isEmpty={items.length === 0}
        loadingLabel="Loading today's patient queue…"
        errorTitle="Patient queue could not be loaded"
        emptyTitle="No appointments in this queue"
        emptyDescription="No pending, confirmed, or in-progress appointments are scheduled for this date."
        onRetry={queue.reload}
        isRefreshing={queue.isRefreshing && items.length > 0}
        refreshingLabel="Refreshing today's patient queue…"
      >
        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]">
          <ol aria-label="Scheduled patients" className="space-y-3">
            {items.map((item) => {
              const active = selected?.id === item.id;
              return (
                <li key={item.id}>
                  <article
                    className={
                      active
                        ? "rounded-3xl border-2 border-emerald-300 bg-white p-4 shadow-soft"
                        : "rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft"
                    }
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-heading text-base font-bold text-slate-900">
                          #{item.queuePosition} · {item.startsAtDhaka}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Patient reference {item.patientId.slice(-8)} ·{" "}
                          {item.mode === "online" ? "Online" : "In person"}
                        </p>
                      </div>
                      <AppointmentStatusBadge status={item.status} />
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge variant="outline">
                        Attendance: {item.attendance}
                      </Badge>
                      <Badge variant="outline">{item.consultationFee.display}</Badge>
                      <Badge variant="outline">
                        {item.bookingType === "online"
                          ? "Online payment"
                          : "Pay at clinic"}
                      </Badge>
                    </div>

                    <div className="mt-3">
                      <ProgressSteps status={item.status} />
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        onClick={() => setSelectedId(item.id)}
                      >
                        Open consultation
                      </Button>
                      {item.status !== "cancelled" ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            loading={busyId === item.id}
                            disabled={item.attendance === "present"}
                            onClick={() =>
                              void runAction(
                                item.id,
                                (token) =>
                                  markOperatorAppointmentAttendance(
                                    item.id,
                                    "present",
                                    token,
                                  ),
                                "Patient marked present",
                              )
                            }
                          >
                            <UserCheck aria-hidden="true" />
                            Present
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            loading={busyId === item.id}
                            disabled={item.attendance === "absent"}
                            onClick={() =>
                              void runAction(
                                item.id,
                                (token) =>
                                  markOperatorAppointmentAttendance(
                                    item.id,
                                    "absent",
                                    token,
                                  ),
                                "Patient marked absent",
                              )
                            }
                          >
                            <UserX aria-hidden="true" />
                            Absent
                          </Button>
                        </>
                      ) : null}
                      {item.status === "confirmed" ||
                      (item.status === "pending" &&
                        item.bookingType === "pay_at_clinic") ? (
                        <Button
                          type="button"
                          size="sm"
                          loading={busyId === item.id}
                          onClick={() =>
                            void runAction(
                              item.id,
                              (token) => startOperatorAppointment(item.id, token),
                              "Consultation started",
                            )
                          }
                        >
                          <Play aria-hidden="true" />
                          Start
                        </Button>
                      ) : null}
                      {item.status === "in_progress" ? (
                        <Button
                          type="button"
                          size="sm"
                          loading={busyId === item.id}
                          onClick={() =>
                            void runAction(
                              item.id,
                              (token) =>
                                completeOperatorAppointment(item.id, token),
                              "Consultation completed",
                            )
                          }
                        >
                          <CheckCircle2 aria-hidden="true" />
                          Complete
                        </Button>
                      ) : null}
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>

          <div className="min-w-0">
            {selected ? (
              <div className="space-y-4">
                <section
                  aria-label="Selected consultation"
                  className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft"
                >
                  <h2 className="font-heading text-lg font-bold text-slate-900">
                    Consultation · {selected.startsAtDhaka}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Patient reference {selected.patientId} · Appointment{" "}
                    {selected.id}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <AppointmentStatusBadge status={selected.status} />
                    <Badge variant="outline">
                      Attendance: {selected.attendance}
                    </Badge>
                    <Badge variant="outline">{selected.consultationFee.display}</Badge>
                  </div>
                </section>

                <ClinicalRecordsPanel
                  patientId={selected.patientId}
                  appointmentId={selected.id}
                />
                <PrescriptionPanel
                  appointmentId={selected.id}
                  canIssue={
                    selected.status === "in_progress" ||
                    selected.status === "completed"
                  }
                />
                <ConsultationNotePanel
                  appointmentId={selected.id}
                  canWrite={
                    selected.status === "in_progress" ||
                    selected.status === "completed"
                  }
                />
              </div>
            ) : (
              <p className="rounded-3xl border border-dashed border-slate-300 bg-white/70 px-4 py-10 text-center text-sm text-slate-500">
                Select an appointment to open its consultation workspace.
              </p>
            )}
          </div>
        </div>
      </AsyncSection>
    </div>
  );
}
