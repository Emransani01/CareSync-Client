import { describe, expect, it } from "vitest";

import type { AppointmentDto } from "@/lib/api/appointments";
import type { PaymentDto } from "@/lib/api/payments";
import { buildPaymentReceipt } from "@/features/dashboard/patient/receipt";

const PAYMENT = {
  id: "680000000000000000000101",
  appointmentId: "680000000000000000000201",
  bookingReference: "680000000000000000000201",
  patientId: "680000000000000000000301",
  operatorId: "680000000000000000000401",
  amountPoisha: 150_050,
  amount: {
    poisha: 150_050,
    currency: "BDT",
    amount: "1,500.50",
    display: "BDT 1,500.50",
  },
  currency: "BDT",
  method: "stripe",
  status: "paid",
  settlementStatus: "paid",
  tranId: "MN1234567890ABCDEF",
  transactionId: "MN1234567890ABCDEF",
  stripeCheckoutSessionId: "cs_test_synthetic",
  stripePaymentIntentId: "pi_test_synthetic",
  paidAt: "2026-09-10T08:05:00.000Z",
  refundedAmountPoisha: 0,
  refundedAmount: {
    poisha: 0,
    currency: "BDT",
    amount: "0",
    display: "BDT 0",
  },
  createdAt: "2026-09-10T08:00:00.000Z",
  updatedAt: "2026-09-10T08:05:00.000Z",
} as PaymentDto;

const APPOINTMENT = {
  id: "680000000000000000000201",
  startsAtDhaka: "2026-09-10T14:00:00+06:00",
  mode: "online",
  consultationFee: {
    poisha: 150_050,
    currency: "BDT",
    amount: "1,500.50",
    display: "BDT 1,500.50",
  },
} as AppointmentDto;

const USER = { name: "Synthetic Patient", email: "patient@example.test" };

describe("payment receipt", () => {
  it("includes verified transaction, booking, amount, and settlement details", () => {
    const receipt = buildPaymentReceipt({
      payment: PAYMENT,
      appointment: APPOINTMENT,
      user: USER,
      generatedAt: new Date("2026-09-11T09:00:00.000Z"),
    });

    expect(receipt.fileName).toBe(
      `caresync-payment-receipt-${PAYMENT.id}.txt`,
    );
    expect(receipt.content).toContain("CareSync Payment Receipt");
    expect(receipt.content).toContain(`Receipt for payment: ${PAYMENT.id}`);
    expect(receipt.content).toContain(`Patient: ${USER.name}`);
    expect(receipt.content).toContain(`Account email: ${USER.email}`);
    expect(receipt.content).toContain(
      `Booking reference: ${PAYMENT.bookingReference}`,
    );
    expect(receipt.content).toContain(
      `Transaction ID: ${PAYMENT.transactionId}`,
    );
    expect(receipt.content).toContain("Settlement: Paid");
    expect(receipt.content).toContain(`Amount: ${PAYMENT.amount.display}`);
    expect(receipt.content).toContain(APPOINTMENT.startsAtDhaka);
    expect(receipt.content).toContain("not a medical document");
    expect(receipt.content).not.toContain("sk_test");
    expect(receipt.content).not.toContain("card");
  });

  it("marks unpaid records and handles a missing appointment", () => {
    const receipt = buildPaymentReceipt({
      payment: {
        ...PAYMENT,
        status: "pending",
        settlementStatus: "unpaid",
        paidAt: undefined,
        transactionId: null,
        tranId: undefined,
      } as PaymentDto,
      user: USER,
    });
    expect(receipt.content).toContain("Settlement: Unpaid");
    expect(receipt.content).toContain("Transaction ID: Not assigned");
    expect(receipt.content).not.toContain("Appointment time:");
  });
});
