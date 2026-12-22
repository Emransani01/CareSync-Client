"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, FileCheck2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  decideOperatorVerification,
  downloadVerificationDocument,
  getOperatorForAdmin,
  inspectVerificationDocument,
  listOperatorAuditHistory,
  listOperatorVerificationDocuments,
  reactivateOperator,
  suspendOperator,
  type VerificationDocument,
} from "@/lib/api/admin-operators";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { downloadBlob } from "@/lib/download";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { ConfirmButton } from "../../components/confirm-button";

/** Admin review of one operator: documents, verification, account, history. */
export function AdminOperatorDetail({ operatorId }: { operatorId: string }) {
  const authorized = useAuthorizedRequest();
  const [reason, setReason] = useState("");
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>(
    [],
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [documentBusyId, setDocumentBusyId] = useState<string | null>(null);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized(async (token) => {
        const [operator, documents, history] = await Promise.all([
          getOperatorForAdmin(operatorId, token, { signal }),
          listOperatorVerificationDocuments(
            operatorId,
            token,
            { page: 1, limit: 50 },
            { signal },
          ),
          listOperatorAuditHistory(operatorId, token, { signal }),
        ]);
        return { operator, documents: documents.items, history };
      }),
    [authorized, operatorId],
  );
  const resource = useApiResource(loader);

  const toggleDocument = (documentId: string) => {
    setSelectedDocumentIds((previous) =>
      previous.includes(documentId)
        ? previous.filter((id) => id !== documentId)
        : [...previous, documentId],
    );
  };

  const decide = async (decision: "verified" | "rejected") => {
    if (decision === "rejected" && reason.trim().length === 0) {
      toast.error("A rejection reason is required.");
      return;
    }
    setBusy(decision);
    try {
      await authorized((token) =>
        decideOperatorVerification(
          operatorId,
          {
            decision,
            ...(reason.trim() ? { reason: reason.trim() } : {}),
            ...(selectedDocumentIds.length > 0
              ? { verificationDocumentIds: selectedDocumentIds }
              : {}),
          },
          token,
        ),
      );
      toast.success(
        decision === "verified"
          ? "Operator verification approved"
          : "Operator verification rejected",
      );
      setReason("");
      setSelectedDocumentIds([]);
      resource.reload();
    } catch (caught) {
      toast.error("Verification decision failed", {
        description: errorMessageFor(caught),
      });
    } finally {
      setBusy(null);
    }
  };

  const changeAccount = async (action: "suspend" | "reactivate") => {
    setBusy(action);
    try {
      await authorized((token) =>
        action === "suspend"
          ? suspendOperator(operatorId, "", token)
          : reactivateOperator(operatorId, "", token),
      );
      toast.success(
        action === "suspend"
          ? "Operator account suspended"
          : "Operator account reactivated",
      );
      resource.reload();
    } catch (caught) {
      toast.error("Account action failed", {
        description: errorMessageFor(caught),
      });
    } finally {
      setBusy(null);
    }
  };

  const inspectAndDownload = async (document: VerificationDocument) => {
    setDocumentBusyId(document.id);
    try {
      await authorized((token) =>
        inspectVerificationDocument(document.id, token),
      );
      const blob = await authorized((token) =>
        downloadVerificationDocument(document.id, token),
      );
      downloadBlob(
        document.fileName ?? `verification-document-${document.id}`,
        blob,
      );
      toast.success("Verification document downloaded", {
        description: "The inspection was recorded in the audit log.",
      });
      resource.reload();
    } catch (caught) {
      toast.error("Verification document could not be downloaded", {
        description: errorMessageFor(caught),
      });
    } finally {
      setDocumentBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/admin/operators"
        className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-white hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to doctor management
      </Link>

      <AsyncSection
        status={resource.status}
        error={resource.error}
        loadingLabel="Loading operator application…"
        errorTitle="Operator application could not be loaded"
        onRetry={resource.reload}
      >
        {resource.data ? (
          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <Avatar
                    name={resource.data.operator.name}
                    src={resource.data.operator.avatarUrl}
                    className="size-14 text-base"
                  />
                  <div className="min-w-0">
                    <h1 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900">
                      {resource.data.operator.name}
                    </h1>
                    <p className="truncate text-sm text-slate-500">
                      {resource.data.operator.email}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {resource.data.operator.department?.name ??
                        "Department unavailable"}{" "}
                      · License {resource.data.operator.licenseNumber}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge
                    variant="outline"
                    className={
                      resource.data.operator.verificationStatus === "verified"
                        ? "border-emerald-600/20 bg-emerald-50 text-emerald-800"
                        : resource.data.operator.verificationStatus === "rejected"
                          ? "border-rose-600/20 bg-rose-50 text-rose-800"
                          : "border-amber-600/20 bg-amber-50 text-amber-800"
                    }
                  >
                    <ShieldCheck aria-hidden="true" />
                    {resource.data.operator.verificationStatus}
                  </Badge>
                  <Badge variant="outline">
                    Account: {resource.data.operator.accountStatus}
                  </Badge>
                </div>
              </div>

              {resource.data.operator.bio ? (
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  {resource.data.operator.bio}
                </p>
              ) : null}
              <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {[
                  [
                    "Qualifications",
                    resource.data.operator.qualifications.join(" · ") ||
                      "None listed",
                  ],
                  [
                    "Experience",
                    resource.data.operator.experienceYears !== undefined
                      ? `${resource.data.operator.experienceYears} years`
                      : "Not listed",
                  ],
                  ["Phone", resource.data.operator.phone ?? "Not provided"],
                  [
                    "Clinics",
                    resource.data.operator.clinics
                      .map((clinic) => clinic.name)
                      .join(", ") || "None associated",
                  ],
                  [
                    "Verified at",
                    resource.data.operator.verifiedAt
                      ? formatDateTime(resource.data.operator.verifiedAt)
                      : "Not verified",
                  ],
                  [
                    "Verified by",
                    resource.data.operator.verifiedBy ?? "Not recorded",
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3"
                  >
                    <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                      {label}
                    </dt>
                    <dd className="mt-1 break-words text-slate-800">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-5 flex flex-wrap gap-2">
                {resource.data.operator.accountStatus === "active" ? (
                  <ConfirmButton
                    label="Suspend account"
                    confirmLabel="Suspend operator"
                    description="The operator will be signed out and blocked from authenticated actions."
                    disabled={busy !== null}
                    onConfirm={() => void changeAccount("suspend")}
                  />
                ) : (
                  <ConfirmButton
                    label="Reactivate account"
                    confirmLabel="Reactivate operator"
                    description="The operator will regain access with their existing role."
                    variant="default"
                    disabled={busy !== null}
                    onConfirm={() => void changeAccount("reactivate")}
                  />
                )}
              </div>
            </section>

            <section
              aria-labelledby="verification-review-heading"
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6"
            >
              <h2
                id="verification-review-heading"
                className="font-heading text-lg font-bold text-slate-900"
              >
                Verification review
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Inspect submitted license/certificate documents, then approve or
                reject. Selected documents are linked to the decision.
              </p>

              {resource.data.documents.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-500">
                  No verification documents have been submitted.
                </p>
              ) : (
                <ul className="mt-4 grid gap-2">
                  {resource.data.documents.map((document) => (
                    <li
                      key={document.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <label className="flex min-w-0 items-start gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={selectedDocumentIds.includes(document.id)}
                            onChange={() => toggleDocument(document.id)}
                            className="mt-1 size-4 rounded border-slate-300 text-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-500/20"
                          />
                          <span className="min-w-0">
                            <span className="block font-semibold text-slate-900">
                              {document.title}
                            </span>
                            <span className="block text-xs text-slate-500">
                              {document.documentType} · {document.mimeType} ·{" "}
                              {document.sizeBytes} bytes ·{" "}
                              {formatDateTime(document.createdAt)}
                            </span>
                          </span>
                        </label>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={documentBusyId === document.id}
                          onClick={() => void inspectAndDownload(document)}
                        >
                          <Download aria-hidden="true" />
                          {documentBusyId === document.id
                            ? "Inspecting…"
                            : "Inspect & download"}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 space-y-2">
                <Label htmlFor="verification-reason">
                  Reason (required to reject)
                </Label>
                <Textarea
                  id="verification-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={500}
                  className="min-h-20"
                  placeholder="Explain the decision for the audit record."
                />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={busy !== null}
                  aria-busy={busy === "verified"}
                  onClick={() => void decide("verified")}
                >
                  <FileCheck2 aria-hidden="true" />
                  {busy === "verified" ? "Approving…" : "Approve verification"}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={busy !== null}
                  aria-busy={busy === "rejected"}
                  onClick={() => void decide("rejected")}
                >
                  {busy === "rejected" ? "Rejecting…" : "Reject verification"}
                </Button>
              </div>
            </section>

            <section
              aria-labelledby="operator-history-heading"
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6"
            >
              <h2
                id="operator-history-heading"
                className="font-heading text-lg font-bold text-slate-900"
              >
                Audit history
              </h2>
              {resource.data.history.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No audit entries for this operator yet.
                </p>
              ) : (
                <ol className="mt-3 grid gap-2">
                  {resource.data.history.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2"
                    >
                      <p className="text-sm font-semibold text-slate-800">
                        {item.action}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDateTime(item.createdAt)} · {item.summary}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        ) : null}
      </AsyncSection>
    </div>
  );
}
