"use client";

import { useCallback, useState } from "react";
import { ReceiptText } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { ListSkeleton } from "@/components/shared/loading-skeletons";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  listAdminTransactions,
  PAYMENT_STATUSES,
  type PaymentStatus,
} from "@/lib/api/payments";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../../components/dashboard-page-header";
import { DashboardPagination } from "../../components/dashboard-pagination";

/** Admin transaction audit with status/date filters and Server pagination. */
export function AdminTransactions() {
  const authorized = useAuthorizedRequest();
  const [status, setStatus] = useState<"all" | PaymentStatus>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listAdminTransactions(
          {
            ...(status !== "all" ? { status } : {}),
            ...(from ? { from } : {}),
            ...(to ? { to } : {}),
            page,
            limit: 10,
          },
          token,
          { signal },
        ),
      ),
    [authorized, status, from, to, page],
  );
  const resource = useApiResource(loader);

  const applyDates = (nextFrom: string, nextTo: string) => {
    if (nextFrom && nextTo && nextFrom > nextTo) {
      toast.error("The start date must be on or before the end date.");
      return;
    }
    setFrom(nextFrom);
    setTo(nextTo);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Admin platform"
        title="Transaction audit"
        description="Every payment record across CareSync with gateway identifiers, settlement state, and Dhaka calendar-date filters."
      />

      <div className="grid gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="transaction-status">Status</Label>
          <Select
            id="transaction-status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as "all" | PaymentStatus);
              setPage(1);
            }}
          >
            <option value="all">All statuses</option>
            {PAYMENT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {value.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="transaction-from">From (Dhaka date)</Label>
          <Input
            id="transaction-from"
            type="date"
            value={from}
            onChange={(event) => applyDates(event.target.value, to)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="transaction-to">To (Dhaka date)</Label>
          <Input
            id="transaction-to"
            type="date"
            value={to}
            onChange={(event) => applyDates(from, event.target.value)}
          />
        </div>
        <div className="flex items-end">
          <p className="pb-2 text-xs text-slate-500">
            {resource.data
              ? `${resource.data.pagination.totalItems} matching transaction${
                  resource.data.pagination.totalItems === 1 ? "" : "s"
                }`
              : "Filters apply immediately."}
          </p>
        </div>
      </div>

      <AsyncSection
        status={resource.status}
        error={resource.error}
        isEmpty={resource.data?.items.length === 0}
        loadingLabel="Loading transactions…"
        errorTitle="Transactions could not be loaded"
        emptyTitle="No transactions match these filters"
        emptyDescription="Adjust the status or date range."
        onRetry={resource.reload}
        skeleton={<ListSkeleton label="Loading transactions…" count={4} />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Updating transactions…"
      >
        {resource.data ? (
          <>
            <ul className="grid gap-3">
              {resource.data.items.map((payment) => (
                <li key={payment.id}>
                  <article className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
                          <ReceiptText aria-hidden="true" className="size-5" />
                        </span>
                        <div>
                          <p className="font-heading text-lg font-bold text-slate-900">
                            {payment.amount.display}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatDateTime(payment.createdAt)} ·{" "}
                            {payment.method}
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
                          {payment.settlementStatus === "paid"
                            ? "Paid"
                            : "Unpaid"}
                        </Badge>
                      </div>
                    </div>

                    <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <dt className="font-semibold text-slate-500">
                          Transaction ID
                        </dt>
                        <dd className="font-mono break-all text-slate-700">
                          {payment.transactionId ?? "Not assigned"}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-slate-500">
                          Booking reference
                        </dt>
                        <dd className="font-mono break-all text-slate-700">
                          {payment.bookingReference}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-slate-500">
                          Patient
                        </dt>
                        <dd className="font-mono break-all text-slate-700">
                          {payment.patientId}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-slate-500">
                          Operator
                        </dt>
                        <dd className="font-mono break-all text-slate-700">
                          {payment.operatorId}
                        </dd>
                      </div>
                    </dl>

                    <details className="mt-3 rounded-2xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs">
                      <summary className="cursor-pointer font-medium text-slate-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none">
                        Gateway details
                      </summary>
                      <dl className="mt-2 grid gap-1 sm:grid-cols-2">
                        <div>
                          <dt className="font-semibold text-slate-500">
                            Checkout session
                          </dt>
                          <dd className="font-mono break-all text-slate-700">
                            {payment.stripeCheckoutSessionId ?? "Not recorded"}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-slate-500">
                            Payment intent
                          </dt>
                          <dd className="font-mono break-all text-slate-700">
                            {payment.stripePaymentIntentId ?? "Not recorded"}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-slate-500">
                            Paid at
                          </dt>
                          <dd className="text-slate-700">
                            {payment.paidAt
                              ? formatDateTime(payment.paidAt)
                              : "Not paid"}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-slate-500">
                            Refunded
                          </dt>
                          <dd className="text-slate-700">
                            {payment.refundedAmount.display}
                          </dd>
                        </div>
                      </dl>
                    </details>
                  </article>
                </li>
              ))}
            </ul>
            <DashboardPagination
              page={resource.data.pagination.page}
              totalPages={resource.data.pagination.totalPages}
              totalItems={resource.data.pagination.totalItems}
              hasNextPage={resource.data.pagination.hasNextPage}
              hasPreviousPage={resource.data.pagination.hasPreviousPage}
              onChange={setPage}
              label="Transaction pages"
              loading={resource.isRefreshing}
            />
          </>
        ) : null}
      </AsyncSection>
    </div>
  );
}
