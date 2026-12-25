import type { AppointmentDto } from "@/lib/api/appointments";
import type { PublicUser } from "@/lib/api/auth";
import type { PaymentDto } from "@/lib/api/payments";
import { formatDateTime } from "@/lib/format";

export interface PaymentReceipt {
  fileName: string;
  content: string;
}

/**
 * Builds a plain-text receipt from the Server-verified payment record. No card
 * data or provider secrets are available to (or included by) the client.
 */
export function buildPaymentReceipt(input: {
  payment: PaymentDto;
  appointment?: AppointmentDto;
  user: Pick<PublicUser, "name" | "email">;
  generatedAt?: Date;
}): PaymentReceipt {
  const { payment, appointment, user } = input;
  const generatedAt = input.generatedAt ?? new Date();
  const lines = [
    "CareSync Payment Receipt",
    "========================",
    `Receipt for payment: ${payment.id}`,
    `Generated: ${formatDateTime(generatedAt)} (Asia/Dhaka)`,
    "",
    `Patient: ${user.name}`,
    `Account email: ${user.email}`,
    `Booking reference: ${payment.bookingReference}`,
    `Appointment: ${payment.appointmentId}`,
    ...(appointment
      ? [
          `Appointment time: ${appointment.startsAtDhaka}`,
          `Consultation mode: ${appointment.mode === "online" ? "Online" : "In person"}`,
          `Consultation fee: ${appointment.consultationFee.display}`,
        ]
      : []),
    "",
    `Transaction ID: ${payment.transactionId ?? "Not assigned"}`,
    `Payment method: ${payment.method}`,
    `Payment status: ${payment.status}`,
    `Settlement: ${payment.settlementStatus === "paid" ? "Paid" : "Unpaid"}`,
    `Amount: ${payment.amount.display}`,
    `Refunded: ${payment.refundedAmount.display}`,
    ...(payment.paidAt ? [`Paid at: ${formatDateTime(payment.paidAt)}`] : []),
    ...(payment.failedAt
      ? [`Failed at: ${formatDateTime(payment.failedAt)}`]
      : []),
    `Record created: ${formatDateTime(payment.createdAt)}`,
    ...(payment.stripeCheckoutSessionId
      ? [`Gateway checkout reference: ${payment.stripeCheckoutSessionId}`]
      : []),
    ...(payment.stripePaymentIntentId
      ? [`Gateway payment reference: ${payment.stripePaymentIntentId}`]
      : []),
    "",
    "This receipt reflects the payment record stored by the CareSync Server.",
    "It is not a medical document. Keep it for your records.",
  ];
  return {
    fileName: `caresync-payment-receipt-${payment.id}.txt`,
    content: lines.join("\n"),
  };
}
