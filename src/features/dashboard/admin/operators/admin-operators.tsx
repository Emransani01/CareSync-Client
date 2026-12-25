"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowRight, Stethoscope } from "lucide-react";

import { AsyncSection } from "@/components/shared/async-section";
import { ListSkeleton } from "@/components/shared/loading-skeletons";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  listOperatorsForAdmin,
  type BmdcConfirmationStatus,
  type VerificationStatus,
} from "@/lib/api/admin-operators";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../../components/dashboard-page-header";
import { DashboardPagination } from "../../components/dashboard-pagination";

function bmdcStatusLabel(status: BmdcConfirmationStatus): string {
  switch (status) {
    case "pending":
      return "Pending review";
    case "internally_reviewed":
      return "Internal review only";
    case "officially_confirmed":
      return "Evidence confirmed by CareSync";
    case "rejected":
      return "Evidence rejected";
    default:
      return "Not submitted";
  }
}

/** Admin doctor directory with verification/account filters. */
export function AdminOperators() {
  const authorized = useAuthorizedRequest();
  const [verificationStatus, setVerificationStatus] = useState<
    "all" | VerificationStatus
  >("all");
  const [bmdcConfirmationStatus, setBmdcConfirmationStatus] = useState<
    "all" | BmdcConfirmationStatus
  >("all");
  const [accountStatus, setAccountStatus] = useState<
    "all" | "active" | "suspended"
  >("all");
  const [page, setPage] = useState(1);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listOperatorsForAdmin(
          {
            ...(verificationStatus !== "all"
              ? { verificationStatus }
              : {}),
            ...(bmdcConfirmationStatus !== "all"
              ? { bmdcConfirmationStatus }
              : {}),
            ...(accountStatus !== "all" ? { accountStatus } : {}),
            page,
            limit: 10,
          },
          token,
          { signal },
        ),
      ),
    [authorized, verificationStatus, bmdcConfirmationStatus, accountStatus, page],
  );
  const resource = useApiResource(loader);

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Admin platform"
        title="Doctor management"
        description="Review operator applications, inspect submitted documents, manage verification badges, and suspend or reactivate accounts."
        actions={
          <ButtonLink href="/dashboard/admin/accounts" variant="outline">
            All accounts
          </ButtonLink>
        }
      />

      <div className="flex flex-wrap items-end gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft">
        <div className="space-y-1.5">
          <Label htmlFor="operator-verification-filter">Verification</Label>
          <Select
            id="operator-verification-filter"
            value={verificationStatus}
            onChange={(event) => {
              setVerificationStatus(
                event.target.value as "all" | VerificationStatus,
              );
              setPage(1);
            }}
          >
            <option value="all">All verification states</option>
            <option value="pending">Pending applications</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="operator-bmdc-filter">BM&DC review</Label>
          <Select
            id="operator-bmdc-filter"
            value={bmdcConfirmationStatus}
            onChange={(event) => {
              setBmdcConfirmationStatus(
                event.target.value as "all" | BmdcConfirmationStatus,
              );
              setPage(1);
            }}
          >
            <option value="all">All BM&DC states</option>
            <option value="not_submitted">Not submitted</option>
            <option value="pending">Pending</option>
            <option value="internally_reviewed">Internally reviewed</option>
            <option value="officially_confirmed">
              Authoritative evidence confirmed
            </option>
            <option value="rejected">Rejected</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="operator-account-filter">Account</Label>
          <Select
            id="operator-account-filter"
            value={accountStatus}
            onChange={(event) => {
              setAccountStatus(
                event.target.value as "all" | "active" | "suspended",
              );
              setPage(1);
            }}
          >
            <option value="all">All account states</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
        </div>
      </div>

      <AsyncSection
        status={resource.status}
        error={resource.error}
        isEmpty={resource.data?.items.length === 0}
        loadingLabel="Loading operators…"
        errorTitle="Operators could not be loaded"
        emptyTitle="No operators match these filters"
        emptyDescription="Try another verification or account state."
        onRetry={resource.reload}
        skeleton={<ListSkeleton label="Loading operators…" count={4} />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Updating operators…"
      >
        {resource.data ? (
          <>
            <ul className="grid gap-3">
              {resource.data.items.map((operator) => (
                <li key={operator.userId}>
                  <article className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
                        <Stethoscope aria-hidden="true" className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-heading text-base font-bold text-slate-900">
                          {operator.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {operator.email}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {operator.clinicCount} clinic
                          {operator.clinicCount === 1 ? "" : "s"} · updated{" "}
                          {formatDateTime(operator.updatedAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={
                          operator.verificationStatus === "verified"
                            ? "border-emerald-600/20 bg-emerald-50 text-emerald-800"
                            : operator.verificationStatus === "rejected"
                              ? "border-rose-600/20 bg-rose-50 text-rose-800"
                              : "border-amber-600/20 bg-amber-50 text-amber-800"
                        }
                      >
                        {operator.verificationStatus}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={
                          operator.bmdcConfirmationStatus ===
                          "officially_confirmed"
                            ? "border-emerald-600/20 bg-emerald-50 text-emerald-800"
                            : operator.bmdcConfirmationStatus === "rejected"
                              ? "border-rose-600/20 bg-rose-50 text-rose-800"
                              : "border-slate-200 bg-slate-50 text-slate-600"
                        }
                      >
                        BM&DC: {bmdcStatusLabel(operator.bmdcConfirmationStatus)}
                      </Badge>
                      <Badge variant="outline">
                        {operator.directoryRecordType === "demo"
                          ? "Demo profile"
                          : `Real listing · ${operator.directoryReviewStatus}`}
                      </Badge>
                      <Badge variant="outline">
                        {operator.accountStatus}
                      </Badge>
                      <Link
                        href={`/dashboard/admin/operators/${operator.userId}`}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
                      >
                        Review
                        <ArrowRight aria-hidden="true" className="size-4" />
                      </Link>
                    </div>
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
              label="Operator pages"
              loading={resource.isRefreshing}
            />
          </>
        ) : null}
      </AsyncSection>
    </div>
  );
}
