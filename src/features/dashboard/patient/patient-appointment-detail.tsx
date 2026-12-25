"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarX2, MapPin } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { DetailSkeleton } from "@/components/shared/loading-skeletons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink, Button } from "@/components/ui/button";
import {
  cancelMyAppointment,
  getMyAppointment,
} from "@/lib/api/appointments";
import { fetchOperator } from "@/lib/api/discovery";
import { listPaymentsForAppointment, initiatePayment } from "@/lib/api/payments";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { createPaymentIdempotencyKey } from "@/lib/booking/idempotency-key";
import { errorMessageFor } from "@/lib/auth/form-errors";
import {
  classifyStripeHandoffError,
  navigateToStripeCheckout,
  prepareStripeHandoff,
} from "@/features/payments/stripe-handoff";
import { AppointmentStatusBadge } from "./appointment-status-badge";
import { ConfirmButton } from "../components/confirm-button";
import { PatientPaymentCard } from "./payment-card";

/**
 * A captured payment with an unrefunded balance blocks cancellation until an
 * administrator completes the refund. Non-settled and fully refunded payments
 * never block cancellation.
 */
function hasOutstandingCapturedBalance(
  payments: readonly { status: string; amountPoisha: number; refundedAmountPoisha: number }[],
): boolean {
  return payments.some(
    (payment) =>
      (payment.status === "paid" || payment.status === "partially_refunded") &&
      payment.amountPoisha - payment.refundedAmountPoisha > 0,
  );
}

/**
 * Full patient appointment detail with payments and cancellation for
 * pending/confirmed appointments without an outstanding captured balance.
 */
export function PatientAppointmentDetail({
  appointmentId,
}: {
  appointmentId: string;
}) {
  const authorized = useAuthorizedRequest();
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);
  const cancellingRef = useRef(false);
  const payingRef = useRef(false);
  const payAttemptRef = useRef<{ appointmentId: string; key: string } | null>(
    null,
  );

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized(async (token) => {
        const appointment = await getMyAppointment(appointmentId, token, {
          signal,
        });
        const operator = await fetchOperator(appointment.operatorId, {
          signal,
        }).catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") {
            throw error;
          }
          return null;
        });
        const payments = await listPaymentsForAppointment(
          appointment.id,
          token,
          { signal },
        );
        return { appointment, operator, payments };
      }),
    [authorized, appointmentId],
  );
  const resource = useApiResource(loader);

  const handleCancel = async () => {
    // Ref guard blocks a second confirmation before React re-renders.
    if (cancellingRef.current) {
      return;
    }
    cancellingRef.current = true;
    setCancelling(true);
    try {
      await authorized((token) => cancelMyAppointment(appointmentId, token));
      toast.success("Appointment cancelled", {
        description: "The consultation slot has been released.",
      });
      resource.reload();
    } catch (error) {
      toast.error("Appointment could not be cancelled", {
        description: errorMessageFor(error),
      });
    } finally {
      cancellingRef.current = false;
      setCancelling(false);
    }
  };

  const handlePayNow = async () => {
    const appointment = resource.data?.appointment;
    if (!appointment || payingRef.current) {
      return;
    }
    if (payAttemptRef.current?.appointmentId !== appointment.id) {
      payAttemptRef.current = {
        appointmentId: appointment.id,
        key: createPaymentIdempotencyKey(),
      };
    }
    const idempotencyKey = payAttemptRef.current.key;

    payingRef.current = true;
    setPaying(true);
    try {
      const result = await authorized((token) =>
        initiatePayment({ appointmentId: appointment.id, idempotencyKey }, token),
      );
      const handoff = prepareStripeHandoff(result, {
        appointmentId: appointment.id,
        patientId: appointment.patientId,
      });
      if (handoff.kind === "already-settled") {
        toast.success(
          handoff.payment.settlementStatus === "paid"
            ? "Payment already completed"
            : "No new checkout is needed",
          {
            description:
              "CareSync did not open a new payment page for this appointment.",
          },
        );
        resource.reload();
        payingRef.current = false;
        setPaying(false);
        return;
      }
      toast.info("Opening secure Stripe checkout…");
      navigateToStripeCheckout(handoff.redirectUrl);
      // Stay busy while the browser navigates away to avoid duplicate starts.
    } catch (error) {
      const classified = classifyStripeHandoffError(error);
      if (classified.action === "new-payment-attempt") {
        payAttemptRef.current = null;
      }
      toast.error("Checkout could not be started", {
        description: classified.message,
      });
      payingRef.current = false;
      setPaying(false);
    }
  };

  const appointmentHoldExpiresAt = resource.data?.appointment.holdExpiresAt;
  const appointmentStatus = resource.data?.appointment.status;
  const cancellable =
    appointmentStatus === "pending" || appointmentStatus === "confirmed";
  const refundRequired = resource.data
    ? hasOutstandingCapturedBalance(resource.data.payments)
    : false;

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/patient/appointments"
        className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-white hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to appointments
      </Link>

      <AsyncSection
        status={resource.status}
        error={resource.error}
        loadingLabel="Loading appointment details…"
        errorTitle="Appointment details could not be loaded"
        onRetry={resource.reload}
        skeleton={<DetailSkeleton label="Loading appointment details…" />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Refreshing appointment details…"
      >
        {resource.data ? (
          <div className="space-y-6">
            <article className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <Avatar
                    name={resource.data.operator?.name ?? "Specialist"}
                    src={resource.data.operator?.avatarUrl}
                    className="size-14 text-base"
                  />
                  <div className="min-w-0">
                    <h1 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900">
                      {resource.data.operator?.name ?? "CareSync specialist"}
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                      {resource.data.operator?.department?.name ??
                        "Department details unavailable"}
                    </p>
                    {resource.data.operator?.clinics[0] ? (
                      <p className="mt-1 flex items-start gap-1 text-xs text-slate-500">
                        <MapPin
                          aria-hidden="true"
                          className="mt-0.5 size-3.5 shrink-0"
                        />
                        {resource.data.operator.clinics[0].name},{" "}
                        {resource.data.operator.clinics[0].city}
                      </p>
                    ) : null}
                  </div>
                </div>
                <AppointmentStatusBadge status={resource.data.appointment.status} />
              </div>

              <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ["Date & time", resource.data.appointment.startsAtDhaka],
                  ["Ends", resource.data.appointment.endsAtDhaka],
                  [
                    "Mode",
                    resource.data.appointment.mode === "online"
                      ? "Online"
                      : "In person",
                  ],
                  ["Consultation fee", resource.data.appointment.consultationFee.display],
                  [
                    "Booking type",
                    resource.data.appointment.bookingType === "online"
                      ? "Online payment"
                      : "Pay at clinic",
                  ],
                  ["Attendance", resource.data.appointment.attendance],
                  ["Appointment ID", resource.data.appointment.id],
                  ["Slot ID", resource.data.appointment.slotId],
                  ["Clinic ID", resource.data.appointment.clinicId],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3"
                  >
                    <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                      {label}
                    </dt>
                    <dd className="mt-1 font-medium break-words text-slate-800">
                      {value}
                    </dd>
                  </div>
                ))}
                {resource.data.appointment.holdExpiresAt ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3">
                    <dt className="text-[0.65rem] font-semibold tracking-wide text-amber-700 uppercase">
                      Payment hold expires
                    </dt>
                    <dd className="mt-1 font-medium text-amber-900">
                      {formatDateTime(resource.data.appointment.holdExpiresAt)}
                    </dd>
                  </div>
                ) : null}
              </dl>

              <section
                aria-labelledby="appointment-timeline-heading"
                className="mt-6"
              >
                <h2
                  id="appointment-timeline-heading"
                  className="font-heading text-base font-bold text-slate-900"
                >
                  Timeline
                </h2>
                <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  {[
                    ["Booked", resource.data.appointment.createdAt],
                    ["Confirmed", resource.data.appointment.confirmedAt],
                    ["Started", resource.data.appointment.startedAt],
                    ["Completed", resource.data.appointment.completedAt],
                    ["Cancelled", resource.data.appointment.cancelledAt],
                  ]
                    .filter(([, value]) => value !== undefined)
                    .map(([label, value]) => (
                      <li
                        key={label}
                        className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2"
                      >
                        <span className="font-medium text-slate-600">
                          {label}
                        </span>
                        <span className="text-xs text-slate-500">
                          {formatDateTime(value as string)}
                        </span>
                      </li>
                    ))}
                </ul>
                {resource.data.appointment.cancellationReason ? (
                  <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                    Cancellation reason:{" "}
                    {resource.data.appointment.cancellationReason}
                  </p>
                ) : null}
              </section>

              {resource.data.appointment.status === "pending" &&
              resource.data.appointment.bookingType === "online" ? (
                <section
                  aria-labelledby="complete-payment-heading"
                  className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4"
                >
                  <h2
                    id="complete-payment-heading"
                    className="font-heading text-base font-bold text-emerald-950"
                  >
                    Complete your payment
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-950/80">
                    You will be redirected to Stripe Checkout. The
                    appointment is confirmed only after the Server verifies
                    the payment.
                  </p>
                  {appointmentHoldExpiresAt ? (
                    <p className="mt-1 text-xs font-medium text-emerald-900">
                      The checkout hold is valid until{" "}
                      {formatDateTime(appointmentHoldExpiresAt)}. If it has
                      expired, cancel this appointment and book a new slot.
                    </p>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    className="mt-3"
                    onClick={() => void handlePayNow()}
                    loading={paying}
                  >
                    {paying ? "Opening checkout…" : "Pay now"}
                  </Button>
                </section>
              ) : null}

              {cancellable && refundRequired ? (
                <section
                  aria-labelledby="refund-required-heading"
                  className="mt-6 rounded-2xl border border-rose-200 bg-rose-50/70 p-4"
                >
                  <h2
                    id="refund-required-heading"
                    className="flex items-center gap-2 font-heading text-base font-bold text-rose-950"
                  >
                    <CalendarX2 aria-hidden="true" className="size-4" />
                    Refund required before cancellation
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-rose-900">
                    This appointment has a captured payment balance that has not
                    been fully refunded. An administrator must complete the
                    refund before the appointment can be cancelled.
                  </p>
                </section>
              ) : null}

              {cancellable && !refundRequired ? (
                <section
                  aria-labelledby="cancel-appointment-heading"
                  className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-4"
                >
                  <h2
                    id="cancel-appointment-heading"
                    className="flex items-center gap-2 font-heading text-base font-bold text-amber-950"
                  >
                    <CalendarX2 aria-hidden="true" className="size-4" />
                    {appointmentStatus === "pending"
                      ? "Cancel this pending appointment"
                      : "Cancel this appointment"}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900">
                    Cancelling releases your slot and cannot be undone. Only
                    unpaid or fully refunded appointments can be cancelled here.
                  </p>
                  <div className="mt-3">
                    <ConfirmButton
                      label="Cancel appointment"
                      confirmLabel="Yes, cancel"
                      description="This releases the slot and cannot be undone."
                      disabled={cancelling}
                      loading={cancelling}
                      onConfirm={() => void handleCancel()}
                    />
                  </div>
                </section>
              ) : null}
            </article>

            <section aria-labelledby="appointment-payments-heading">
              <h2
                id="appointment-payments-heading"
                className="font-heading text-lg font-bold text-slate-900"
              >
                Payments for this appointment
              </h2>
              {resource.data.payments.length > 0 ? (
                <ul className="mt-3 grid gap-4">
                  {resource.data.payments.map((payment) => (
                    <li key={payment.id}>
                      <PatientPaymentCard
                        entry={{
                          payment,
                          appointment: resource.data!.appointment,
                        }}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 flex items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-6 text-sm text-slate-500">
                  <Badge variant="outline">No payments</Badge>
                  No payment records exist for this appointment yet.
                </p>
              )}
            </section>

            <ButtonLink
              href={`/doctors/${resource.data.appointment.operatorId}`}
              variant="outline"
            >
              View specialist profile
            </ButtonLink>
          </div>
        ) : null}
      </AsyncSection>
    </div>
  );
}
