"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  LoaderCircle,
  TriangleAlert,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import type { AppointmentDto } from "@/lib/api/appointments";
import type { PaymentDto } from "@/lib/api/payments";
import { initiatePayment } from "@/lib/api/payments";
import { createPaymentIdempotencyKey } from "@/lib/booking/idempotency-key";
import { formatDateTime } from "@/lib/format";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import {
  dhakaTimeFromDateTime,
  formatDhakaDateLabel,
} from "@/lib/scheduling/dhaka-time";

import {
  classifyStripeHandoffError,
  navigateToStripeCheckout,
  prepareStripeHandoff,
  type StripeHandoffFailure,
} from "@/features/payments/stripe-handoff";

interface BookingConfirmationProps {
  appointment: AppointmentDto;
  onBookAnother: () => void;
}

/**
 * Booking result confirmation. Uses only Server-returned appointment fields;
 * a hold-expiration time is shown only when the Server supplies one.
 *
 * Online (Stripe) appointments show an explicit Pay now action. Payment
 * initiation only starts after the patient activates that action, reuses one
 * idempotency key across retries, and redirects only after a validated Server
 * response. Pay-at-clinic appointments never initiate payment here.
 */
export function BookingConfirmation({
  appointment,
  onBookAnother,
}: BookingConfirmationProps) {
  const authorized = useAuthorizedRequest();
  const isOnline = appointment.bookingType === "online";

  const [paying, setPaying] = useState(false);
  const [failure, setFailure] = useState<StripeHandoffFailure | null>(null);
  const [settledPayment, setSettledPayment] = useState<PaymentDto | null>(
    null,
  );
  const inFlightRef = useRef(false);
  const attemptRef = useRef<{ appointmentId: string; key: string } | null>(
    null,
  );

  async function handlePayNow() {
    if (!isOnline || inFlightRef.current) {
      return;
    }
    const appointmentId = appointment.id;
    if (attemptRef.current?.appointmentId !== appointmentId) {
      attemptRef.current = {
        appointmentId,
        key: createPaymentIdempotencyKey(),
      };
    }
    const idempotencyKey = attemptRef.current.key;

    inFlightRef.current = true;
    setPaying(true);
    setFailure(null);

    try {
      const result = await authorized((token) =>
        initiatePayment({ appointmentId, idempotencyKey }, token),
      );
      const handoff = prepareStripeHandoff(result, {
        appointmentId: appointment.id,
        patientId: appointment.patientId,
      });
      if (handoff.kind === "already-settled") {
        setSettledPayment(handoff.payment);
        setPaying(false);
        inFlightRef.current = false;
        return;
      }
      navigateToStripeCheckout(handoff.redirectUrl);
      // Keep the button busy while the browser navigates away so the same
      // initiation cannot be triggered twice.
    } catch (error) {
      const classified = classifyStripeHandoffError(error);
      if (classified.action === "new-payment-attempt") {
        attemptRef.current = null;
      }
      setFailure(classified);
      setPaying(false);
      inFlightRef.current = false;
    }
  }

  const alreadyPaid = settledPayment?.settlementStatus === "paid";

  return (
    <section
      aria-labelledby="booking-confirmation-heading"
      className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:p-6"
    >
      <div role="status" aria-live="polite">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white text-emerald-700 ring-1 ring-emerald-600/10">
            <CheckCircle2 aria-hidden="true" className="size-5" />
          </span>
          <div>
            <Badge variant="soft">
              {isOnline ? "Payment pending" : "Booked"}
            </Badge>
            <h2
              id="booking-confirmation-heading"
              className="mt-2 font-heading text-xl font-bold text-slate-900 sm:text-2xl"
            >
              {isOnline
                ? "Appointment created — payment pending"
                : "Appointment booked"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {isOnline
                ? "Your appointment is created and the slot is being held while payment is pending. No payment has been started yet. Select Pay now to continue to Stripe's secure checkout; the appointment is confirmed only after CareSync verifies payment."
                : "Your appointment is booked. Pay the consultation fee at the clinic."}
            </p>
          </div>
        </div>
      </div>

      {isOnline && appointment.holdExpiresAt ? (
        <p className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm font-medium text-amber-900">
          <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>
            Payment hold expires at{" "}
            <time dateTime={appointment.holdExpiresAt}>
              {formatDateTime(appointment.holdExpiresAt)}
            </time>{" "}
            (Asia/Dhaka).
          </span>
        </p>
      ) : null}

      {settledPayment ? (
        <div
          role="status"
          className="mt-4 rounded-2xl border border-emerald-200 bg-white/80 px-4 py-3 text-sm text-emerald-950"
        >
          <p className="font-semibold">
            {alreadyPaid
              ? "Payment already completed"
              : "No new checkout is needed"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-emerald-950/80">
            {alreadyPaid
              ? `CareSync reports this appointment's payment as ${settledPayment.status.replaceAll("_", " ")}. No new checkout page was opened.`
              : "CareSync did not return a checkout page for this appointment. Check the appointment for its latest payment status."}
          </p>
        </div>
      ) : null}

      {failure ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-sm text-rose-900"
        >
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-rose-600"
          />
          <p>{failure.message}</p>
        </div>
      ) : null}

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-100 bg-white/80 px-4 py-3">
          <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Date
          </dt>
          <dd className="mt-1 font-semibold text-slate-900">
            {formatDhakaDateLabel(appointment.dateDhaka)}
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white/80 px-4 py-3">
          <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Time ({appointment.timezone})
          </dt>
          <dd className="mt-1 font-semibold text-slate-900">
            {dhakaTimeFromDateTime(appointment.startsAtDhaka)} —{" "}
            {dhakaTimeFromDateTime(appointment.endsAtDhaka)}
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white/80 px-4 py-3">
          <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Mode
          </dt>
          <dd className="mt-1 font-semibold text-slate-900">
            {appointment.mode === "online" ? "Online" : "In person"}
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white/80 px-4 py-3">
          <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Consultation fee
          </dt>
          <dd className="mt-1 font-semibold text-slate-900">
            {appointment.consultationFee.display}
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white/80 px-4 py-3 sm:col-span-2">
          <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Appointment ID
          </dt>
          <dd className="mt-1 font-mono text-sm break-all text-slate-800">
            {appointment.id}
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {isOnline && !settledPayment ? (
          <Button
            type="button"
            onClick={() => void handlePayNow()}
            disabled={paying}
            aria-busy={paying}
          >
            {paying ? (
              <>
                <LoaderCircle aria-hidden="true" className="animate-spin" />
                Opening secure checkout…
              </>
            ) : (
              "Pay now"
            )}
          </Button>
        ) : null}
        {settledPayment ? (
          <ButtonLink
            href={`/dashboard/patient/appointments/${appointment.id}`}
          >
            View appointment
          </ButtonLink>
        ) : null}
        <ButtonLink
          href="/dashboard/patient/appointments"
          variant={isOnline && !settledPayment ? "outline" : "default"}
        >
          View my appointments
        </ButtonLink>
        <Button
          type="button"
          variant="outline"
          onClick={onBookAnother}
          disabled={paying}
        >
          Book another appointment
        </Button>
      </div>
    </section>
  );
}
