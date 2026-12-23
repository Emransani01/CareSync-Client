"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { LoaderCircle, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  createAppointment,
  type AppointmentDto,
  type BookingPaymentMethod,
} from "@/lib/api/appointments";
import { ApiError } from "@/lib/api/client";
import type { PublicSlot } from "@/lib/api/slots";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { createBookingIdempotencyKey } from "@/lib/booking/idempotency-key";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";

interface BookingSubmissionProps {
  slot: PublicSlot;
  onBooked: (appointment: AppointmentDto) => void;
  onSlotUnavailable: (message: string) => void;
  onSubmittingChange: (submitting: boolean) => void;
}

type BookingFailure = {
  message: string;
  action?: "new-attempt";
};

type BookingErrorOutcome =
  | { kind: "slot-unavailable"; message: string }
  | { kind: "failure"; failure: BookingFailure };

const PAYMENT_OPTIONS: ReadonlyArray<{
  value: BookingPaymentMethod;
  label: string;
  description: string;
}> = [
  {
    value: "stripe",
    label: "Pay online with Stripe",
    description:
      "Creates a pending booking with a short payment hold. Payment is completed separately; this step does not open Stripe Checkout.",
  },
  {
    value: "pay_at_clinic",
    label: "Pay at clinic",
    description:
      "Books the appointment now and lets you pay the consultation fee at the clinic.",
  },
];

function classifyBookingError(error: unknown): BookingErrorOutcome {
  if (error instanceof ApiError) {
    if (error.code === "SLOT_NOT_AVAILABLE") {
      return {
        kind: "slot-unavailable",
        message:
          "This slot is no longer available for booking. Available slots have been refreshed — please choose another slot.",
      };
    }
    if (error.status === 404 || error.code === "RESOURCE_NOT_FOUND") {
      return {
        kind: "slot-unavailable",
        message:
          "This slot could not be found. Available slots have been refreshed — please choose another slot.",
      };
    }
    if (error.code === "IDEMPOTENCY_CONFLICT") {
      return {
        kind: "failure",
        failure: {
          message: `${error.message} Start a new booking attempt if you intentionally changed the booking.`,
          action: "new-attempt",
        },
      };
    }
    if (error.isNetworkError) {
      return {
        kind: "failure",
        failure: {
          message:
            "We couldn't reach CareSync, so the booking was not confirmed. Check your connection and try again. Retrying reuses the same booking attempt.",
        },
      };
    }
    if (error.isUnauthorized) {
      return {
        kind: "failure",
        failure: {
          message:
            "Your session has expired. Sign in again to continue this booking.",
        },
      };
    }
    if (error.isForbidden) {
      return {
        kind: "failure",
        failure: {
          message: "Your account is not allowed to book this appointment.",
        },
      };
    }
    return {
      kind: "failure",
      failure: {
        message:
          error.message || "The appointment could not be booked. Please try again.",
      },
    };
  }
  return {
    kind: "failure",
    failure: { message: errorMessageFor(error) },
  };
}

/**
 * Authenticated booking submission for one selected slot.
 *
 * A stable idempotency key is generated for each logical (slot, payment method)
 * attempt and reused on retries. Changing the selected slot remounts this
 * component, and changing the payment method changes the attempt fingerprint on
 * the next submit, so each genuinely different attempt gets a new key. Renders
 * only create requests with `slotId`, `paymentMethod`, and `idempotencyKey`.
 */
export function BookingSubmission({
  slot,
  onBooked,
  onSlotUnavailable,
  onSubmittingChange,
}: BookingSubmissionProps) {
  const authorized = useAuthorizedRequest();
  const headingId = useId();
  const paymentFieldName = useId();

  const [paymentMethod, setPaymentMethod] = useState<BookingPaymentMethod | "">(
    "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<BookingFailure | null>(null);
  const attemptRef = useRef<{ fingerprint: string; key: string } | null>(null);
  const inFlightRef = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current || paymentMethod === "") {
      return;
    }

    const fingerprint = `${slot.id}:${paymentMethod}`;
    if (attemptRef.current?.fingerprint !== fingerprint) {
      attemptRef.current = {
        fingerprint,
        key: createBookingIdempotencyKey(),
      };
    }
    const idempotencyKey = attemptRef.current.key;

    inFlightRef.current = true;
    setFailure(null);
    setSubmitting(true);
    onSubmittingChange(true);

    let booked: AppointmentDto | null = null;
    let slotUnavailableMessage: string | null = null;
    try {
      booked = await authorized((token) =>
        createAppointment(
          { slotId: slot.id, paymentMethod, idempotencyKey },
          token,
        ),
      );
    } catch (error) {
      const outcome = classifyBookingError(error);
      if (outcome.kind === "slot-unavailable") {
        slotUnavailableMessage = outcome.message;
      } else {
        setFailure(outcome.failure);
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
      onSubmittingChange(false);
    }

    if (booked) {
      onBooked(booked);
      return;
    }
    if (slotUnavailableMessage) {
      onSlotUnavailable(slotUnavailableMessage);
    }
  }

  function handlePaymentChange(nextMethod: BookingPaymentMethod) {
    if (submitting) {
      return;
    }
    setPaymentMethod(nextMethod);
    setFailure(null);
  }

  function startNewAttempt() {
    attemptRef.current = null;
    setFailure(null);
  }

  return (
    <section
      aria-labelledby={headingId}
      className="mb-5 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5"
    >
      <h3
        id={headingId}
        className="font-heading text-base font-bold text-slate-900"
      >
        Complete your booking
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
        Choose how you want to pay. Submitting creates the appointment after
        CareSync rechecks this slot&apos;s availability.
      </p>

      <form className="mt-4" onSubmit={handleSubmit} noValidate>
        <fieldset disabled={submitting}>
          <legend className="text-sm font-semibold text-slate-800">
            Payment method
          </legend>
          <div className="mt-2 grid gap-2">
            {PAYMENT_OPTIONS.map((option) => (
              <label
                key={option.value}
                className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3 transition-colors has-[:checked]:border-emerald-400 has-[:checked]:bg-emerald-50/60"
              >
                <input
                  type="radio"
                  name={paymentFieldName}
                  value={option.value}
                  checked={paymentMethod === option.value}
                  onChange={() => handlePaymentChange(option.value)}
                  disabled={submitting}
                  className="mt-1 size-4 shrink-0 accent-emerald-600"
                />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">
                    {option.description}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {failure ? (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-sm text-rose-900"
          >
            <TriangleAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-rose-600"
            />
            <div>
              <p>{failure.message}</p>
              {failure.action === "new-attempt" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={startNewAttempt}
                  disabled={submitting}
                >
                  Start a new booking attempt
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            disabled={submitting || paymentMethod === ""}
            aria-busy={submitting}
          >
            {submitting ? (
              <>
                <LoaderCircle aria-hidden="true" className="animate-spin" />
                Booking appointment…
              </>
            ) : (
              "Book appointment"
            )}
          </Button>
          {paymentMethod === "" ? (
            <p className="text-xs text-slate-500">
              Choose a payment method to continue.
            </p>
          ) : null}
        </div>
      </form>
    </section>
  );
}
