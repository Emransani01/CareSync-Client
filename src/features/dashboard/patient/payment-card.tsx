"use client";

import { Download, ReceiptText, FileText } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBdtPoisha, formatDateTime } from "@/lib/format";
import { downloadTextFile } from "@/lib/download";
import { buildPaymentReceipt, buildPaymentInvoice } from "./receipt";
import type { PaymentWithContext } from "./patient-data";

/**
 * Payment history entry with transaction details and a receipt generated from
 * the Server-verified payment record.
 */
export function PatientPaymentCard({
  entry,
}: {
  entry: PaymentWithContext;
}) {
  const { user } = useAuth();
  const { payment, appointment } = entry;

  const handleDownloadReceipt = () => {
    if (!user) {
      toast.error("Sign in again to download this receipt.");
      return;
    }
    const receipt = buildPaymentReceipt({ payment, appointment, user });
    downloadTextFile(receipt.fileName, receipt.content);
    toast.success("Receipt downloaded", {
      description: "Your payment receipt has been saved as a text file.",
    });
  };

  const handleDownloadInvoice = () => {
    if (!user) {
      toast.error("Sign in again to download this invoice.");
      return;
    }
    const invoice = buildPaymentInvoice({ payment, appointment, user });
    downloadTextFile(invoice.fileName, invoice.content);
    toast.success("Invoice downloaded", {
      description: "Your payment invoice has been saved as a text file.",
    });
  };

  // Build an optional fee breakdown from the appointment's consultation fee
  // and the total payment amount. Both are in integer poisha; convert to display
  // only when the values genuinely exist.
  const consultationFeePoisha = appointment.consultationFeePoisha;
  const totalPoisha = payment.amountPoisha;
  const hasConsultationFee = Number.isInteger(consultationFeePoisha) && consultationFeePoisha > 0;
  const hasTotal = Number.isInteger(totalPoisha) && totalPoisha > 0;
  const consultationFeeDisplay = hasConsultationFee
    ? formatBdtPoisha(consultationFeePoisha)
    : null;
  const totalDisplay = hasTotal ? formatBdtPoisha(totalPoisha) : null;
  const otherChargesPoisha = hasTotal && hasConsultationFee
    ? totalPoisha - consultationFeePoisha
    : undefined;
  const otherChargesDisplay = otherChargesPoisha !== undefined && otherChargesPoisha > 0
    ? `(+ other: ${formatBdtPoisha(otherChargesPoisha)})`
    : "";

  return (
    <article className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
            <ReceiptText aria-hidden="true" className="size-5" />
          </span>
          <div>
            <h3 className="font-heading text-lg font-bold text-slate-900">
              {payment.amount.display}
            </h3>
            <p className="text-xs text-slate-500">
              {formatDateTime(payment.createdAt)} · {payment.method}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline" className="capitalize">
            {payment.status.replaceAll("_", " ")}
          </Badge>
          <Badge
            variant="outline"
            className={
              payment.settlementStatus === "paid"
                ? "border-emerald-600/20 bg-emerald-50 text-emerald-800"
                : "border-amber-600/20 bg-amber-50 text-amber-800"
            }
          >
            {payment.settlementStatus === "paid" ? "Paid" : "Unpaid"}
          </Badge>
        </div>
      </div>

      {/* Fee breakdown section — shown only when genuine values exist */}
      {hasConsultationFee || hasTotal || otherChargesDisplay ? (
        <dl className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
          {hasConsultationFee && (
            <div>
              <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                Consultation fee
              </dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-700">
                {consultationFeeDisplay}
              </dd>
            </div>
          )}
          {hasTotal && (
            <div>
              <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                Total
              </dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-700">
                {totalDisplay}
              </dd>
            </div>
          )}
          {otherChargesDisplay && (
            <div>
              <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                Other charges
              </dt>
              <dd className="mt-0.5 font-mono text-xs text-emerald-700">
                {otherChargesDisplay}
              </dd>
            </div>
          )}
        </dl>
      ) : null}

      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            Transaction ID
          </dt>
          <dd className="mt-0.5 font-mono text-xs break-all text-slate-700">
            {payment.transactionId ?? "Not assigned"}
          </dd>
        </div>
        <div>
          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            Booking reference
          </dt>
          <dd className="mt-0.5 font-mono text-xs break-all text-slate-700">
            {payment.bookingReference}
          </dd>
        </div>
        <div>
          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            Appointment time
          </dt>
          <dd className="mt-0.5 text-slate-700">
            {appointment.startsAtDhaka}
          </dd>
        </div>
        <div>
          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            Refunded
          </dt>
          <dd className="mt-0.5 text-slate-700">
            {payment.refundedAmount.display}
          </dd>
        </div>
      </dl>

      <details className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium text-slate-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none">
          Transaction details
        </summary>
        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
          <div>
            <dt className="font-semibold text-slate-500">Payment ID</dt>
            <dd className="font-mono break-all text-slate-700">
              {payment.id}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Appointment</dt>
            <dd className="font-mono break-all text-slate-700">
              {payment.appointmentId}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Gateway checkout</dt>
            <dd className="font-mono break-all text-slate-700">
              {payment.stripeCheckoutSessionId ?? "Not recorded"}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Gateway payment</dt>
            <dd className="font-mono break-all text-slate-700">
              {payment.stripePaymentIntentId ?? "Not recorded"}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Paid at</dt>
            <dd className="text-slate-700">
              {payment.paidAt ? formatDateTime(payment.paidAt) : "Not paid"}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Last updated</dt>
            <dd className="text-slate-700">
              {formatDateTime(payment.updatedAt)}
            </dd>
          </div>
        </dl>
      </details>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          Receipt generated from the verified Server payment record.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={handleDownloadReceipt}>
          <Download aria-hidden="true" />
          Download receipt
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={handleDownloadInvoice}>
          <FileText aria-hidden="true" />
          Download invoice
        </Button>
      </div>
    </article>
  );
}