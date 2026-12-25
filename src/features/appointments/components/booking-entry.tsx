"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

import { DetailSkeleton } from "@/components/shared/loading-skeletons";
import { InlineLoader } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { fetchOperator } from "@/lib/api/discovery";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { parseBookingOperatorId } from "@/lib/booking/booking-context";
import { useApiResource } from "@/lib/hooks/use-api-resource";

import { SlotPicker } from "./slot-picker";

/**
 * Patient booking entry for `/appointments?operatorId=<id>`.
 *
 * The specialist context from Task 1 is preserved and now backed by the public
 * operator profile and public slot discovery APIs. Selecting a slot is not a
 * reservation; the selected slot exposes the appointment creation form, while
 * payment handoff remains outside this entry step.
 */
export function BookingEntry() {
  const searchParams = useSearchParams();
  const operatorId = parseBookingOperatorId(searchParams);

  if (!operatorId) {
    return (
      <section
        aria-labelledby="booking-entry-title"
        className="mx-auto max-w-2xl rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-card sm:p-10"
      >
        <Badge variant="demo">Booking link incomplete</Badge>
        <h1
          id="booking-entry-title"
          className="mt-4 font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
        >
          Choose a specialist to book
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          This booking link is missing a valid specialist selection. Choose a
          verified specialist from the directory to start a booking.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/doctors">Find a specialist</ButtonLink>
          <ButtonLink href="/dashboard/patient/appointments" variant="outline">
            My appointments
          </ButtonLink>
        </div>
      </section>
    );
  }

  return <BookingWorkspace key={operatorId} operatorId={operatorId} />;
}

function BookingWorkspace({ operatorId }: { operatorId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => fetchOperator(operatorId, { signal }),
    [operatorId],
  );
  const operatorResource = useApiResource(loader);
  const operatorUnavailable =
    operatorResource.error instanceof ApiError &&
    (operatorResource.error.status === 404 ||
      operatorResource.error.code === "RESOURCE_NOT_FOUND");

  return (
    <section
      aria-labelledby="booking-entry-title"
      className="mx-auto max-w-3xl rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-card sm:p-10"
    >
      <Badge variant="soft">Patient booking — choose a slot</Badge>
      <h1
        id="booking-entry-title"
        className="mt-4 font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
      >
        Book an appointment
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
        Choose an available slot for your selected specialist. Availability,
        consultation mode, and fees come directly from CareSync. Selecting a
        slot does not reserve it; review the booking form to create the
        appointment.
      </p>

      <dl className="mt-6 rounded-2xl bg-slate-50 px-4 py-3">
        <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
          Selected specialist
        </dt>
        <dd className="mt-1">
          {operatorResource.data ? (
            <p className="font-heading text-base font-bold text-slate-900">
              {operatorResource.data.name}
              {operatorResource.data.department ? (
                <span className="ml-2 text-xs font-medium text-slate-500">
                  {operatorResource.data.department.name}
                </span>
              ) : null}
            </p>
          ) : null}
          <span className="mt-0.5 block font-mono text-sm break-all text-slate-700">
            {operatorId}
          </span>
        </dd>
      </dl>

      {operatorResource.status === "loading" &&
      !operatorResource.isRefreshing ? (
        <div className="mt-6">
          <DetailSkeleton label="Loading specialist details…" />
        </div>
      ) : null}

      {operatorResource.isRefreshing ? (
        <div className="mt-4">
          <InlineLoader label="Refreshing specialist details…" />
        </div>
      ) : null}

      {operatorResource.status === "error" ? (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-rose-200 bg-rose-50/60 px-5 py-8 text-center"
        >
          <h2 className="font-heading text-xl font-bold text-slate-900">
            {operatorUnavailable
              ? "Specialist unavailable"
              : "Unable to load specialist details"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            {operatorUnavailable
              ? "This specialist is not available for booking. The booking link may be outdated, or the specialist may be inactive or unverified."
              : errorMessageFor(operatorResource.error)}
          </p>
          <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
            {operatorUnavailable ? null : (
              <Button onClick={operatorResource.reload}>
                Try again
              </Button>
            )}
            <ButtonLink href="/doctors" variant="outline">
              Find a specialist
            </ButtonLink>
            <ButtonLink href="/dashboard/patient/appointments" variant="ghost">
              My appointments
            </ButtonLink>
          </div>
        </div>
      ) : null}

      {operatorResource.status === "success" && operatorResource.data ? (
        <>
          <SlotPicker operator={operatorResource.data} enableBooking />
          <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row">
            <ButtonLink href={`/doctors/${operatorId}`} variant="outline">
              View specialist profile
            </ButtonLink>
            <ButtonLink href="/doctors" variant="ghost">
              Browse other specialists
            </ButtonLink>
          </div>
        </>
      ) : null}
    </section>
  );
}
