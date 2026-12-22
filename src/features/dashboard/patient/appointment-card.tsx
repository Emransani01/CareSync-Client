import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, Video } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { AppointmentStatusBadge } from "./appointment-status-badge";
import type { AppointmentWithOperator } from "./patient-data";

/** Appointment summary card for the patient's list and overview. */
export function PatientAppointmentCard({
  entry,
}: {
  entry: AppointmentWithOperator;
}) {
  const { appointment, operator } = entry;
  const clinic =
    operator?.clinics.find((item) => item.id === appointment.clinicId) ??
    operator?.clinics[0];

  return (
    <article className="flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Avatar
            name={operator?.name ?? "Specialist"}
            src={operator?.avatarUrl}
            className="size-12"
          />
          <div className="min-w-0">
            <h3 className="font-heading text-lg font-bold text-slate-900">
              {operator?.name ?? "CareSync specialist"}
            </h3>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              {operator?.department?.name ?? "Department details unavailable"}
            </p>
            {clinic ? (
              <p className="mt-1 flex items-start gap-1 text-xs text-slate-500">
                <MapPin
                  aria-hidden="true"
                  className="mt-0.5 size-3.5 shrink-0"
                />
                {clinic.name}, {clinic.city}
              </p>
            ) : null}
          </div>
        </div>
        <AppointmentStatusBadge status={appointment.status} />
      </div>

      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <dt className="flex items-center gap-1 text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            <CalendarDays aria-hidden="true" className="size-3" />
            Date & time
          </dt>
          <dd className="mt-0.5 font-semibold text-slate-800">
            {appointment.startsAtDhaka}
          </dd>
        </div>
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <dt className="flex items-center gap-1 text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            <Video aria-hidden="true" className="size-3" />
            Mode
          </dt>
          <dd className="mt-0.5 font-semibold text-slate-800">
            {appointment.mode === "online" ? "Online" : "In person"}
          </dd>
        </div>
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            Consultation fee
          </dt>
          <dd className="mt-0.5 font-semibold text-slate-800">
            {appointment.consultationFee.display}
          </dd>
        </div>
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            Booking
          </dt>
          <dd className="mt-0.5 font-semibold text-slate-800">
            {appointment.bookingType === "online"
              ? "Online payment"
              : "Pay at clinic"}
          </dd>
        </div>
      </dl>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <Link
          href={`/dashboard/patient/appointments/${appointment.id}`}
          className="text-xs font-medium text-slate-500 underline-offset-4 hover:text-emerald-700 hover:underline"
        >
          Ref {appointment.id.slice(-8)}
        </Link>
        <ButtonLink
          href={`/dashboard/patient/appointments/${appointment.id}`}
          variant="outline"
          size="sm"
        >
          View details
          <ArrowRight aria-hidden="true" />
        </ButtonLink>
      </div>
    </article>
  );
}
