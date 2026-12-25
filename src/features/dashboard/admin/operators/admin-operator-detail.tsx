"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, FileCheck2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { DetailSkeleton } from "@/components/shared/loading-skeletons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  BMDC_AUTHORITATIVE_DOCUMENT_TYPES,
  BMDC_AUTHORITATIVE_EVIDENCE_SOURCES,
  BMDC_AUTHORITATIVE_EVIDENCE_TYPES,
  decideBmdcConfirmation,
  decideOperatorDirectoryReview,
  decideOperatorProfileProvenance,
  decideOperatorVerification,
  downloadVerificationDocument,
  getOperatorForAdmin,
  inspectVerificationDocument,
  listOperatorAuditHistory,
  listOperatorVerificationDocuments,
  reactivateOperator,
  suspendOperator,
  type BmdcDecisionInput,
  type VerificationDocument,
} from "@/lib/api/admin-operators";
import {
  BMDC_EVIDENCE_SOURCES,
  BMDC_EVIDENCE_TYPES,
  type BmdcEvidenceSource,
  type BmdcEvidenceType,
} from "@/lib/api/operator-profile";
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
  const [bmdcReason, setBmdcReason] = useState("");
  const [directoryReason, setDirectoryReason] = useState("");
  const [provenanceReason, setProvenanceReason] = useState("");
  const [duplicateCheckCompleted, setDuplicateCheckCompleted] = useState(false);
  const [bmdcEvidenceSource, setBmdcEvidenceSource] =
    useState<BmdcEvidenceSource>("bmdc_official_document");
  const [bmdcEvidenceType, setBmdcEvidenceType] =
    useState<BmdcEvidenceType>("registration_certificate");
  const [bmdcAttested, setBmdcAttested] = useState(false);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>(
    [],
  );
  const [busy, setBusy] = useState<string | null>(null);
  const busyRef = useRef(false);
  const [documentBusyId, setDocumentBusyId] = useState<string | null>(null);
  const documentBusyRef = useRef(false);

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

  const selectedDocuments = (resource.data?.documents ?? []).filter(
    (document) => selectedDocumentIds.includes(document.id),
  );
  const hasMedicalLicense = selectedDocuments.some(
    (document) => document.documentType === "medical_license",
  );
  const hasAuthoritativeBmdcDocument = selectedDocuments.some((document) =>
    (BMDC_AUTHORITATIVE_DOCUMENT_TYPES as readonly string[]).includes(
      document.documentType,
    ),
  );
  const hasAuthoritativeEvidenceSource = (
    BMDC_AUTHORITATIVE_EVIDENCE_SOURCES as readonly string[]
  ).includes(bmdcEvidenceSource);
  const hasAuthoritativeEvidenceType = (
    BMDC_AUTHORITATIVE_EVIDENCE_TYPES as readonly string[]
  ).includes(bmdcEvidenceType);
  const canOfficiallyConfirm =
    selectedDocumentIds.length > 0 &&
    hasAuthoritativeBmdcDocument &&
    hasAuthoritativeEvidenceSource &&
    hasAuthoritativeEvidenceType &&
    bmdcAttested;

  const toggleDocument = (documentId: string) => {
    setSelectedDocumentIds((previous) =>
      previous.includes(documentId)
        ? previous.filter((id) => id !== documentId)
        : [...previous, documentId],
    );
  };

  const decide = async (decision: "verified" | "rejected") => {
    if (busyRef.current) {
      return;
    }
    if (decision === "rejected" && reason.trim().length === 0) {
      toast.error("A rejection reason is required.");
      return;
    }
    busyRef.current = true;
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
      busyRef.current = false;
      setBusy(null);
    }
  };

  const decideDirectory = async (decision: "approved" | "rejected") => {
    if (busyRef.current) {
      return;
    }
    if (!directoryReason.trim()) {
      toast.error("A directory review reason is required.");
      return;
    }
    busyRef.current = true;
    setBusy(`directory:${decision}`);
    try {
      await authorized((token) =>
        decideOperatorDirectoryReview(
          operatorId,
          {
            decision,
            reason: directoryReason.trim(),
            duplicateCheckCompleted,
          },
          token,
        ),
      );
      toast.success(
        decision === "approved"
          ? "Real doctor directory listing approved"
          : "Real doctor directory listing rejected",
      );
      setDirectoryReason("");
      setDuplicateCheckCompleted(false);
      resource.reload();
    } catch (caught) {
      toast.error("Directory review decision failed", {
        description: errorMessageFor(caught),
      });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  const decideSource = async (
    sourceId: string,
    decision: "accepted" | "rejected" | "conflict" | "stale",
  ) => {
    if (busyRef.current) {
      return;
    }
    if (decision !== "accepted" && !provenanceReason.trim()) {
      toast.error("Enter a reason for this source review decision.");
      return;
    }
    busyRef.current = true;
    setBusy(`source:${sourceId}`);
    try {
      await authorized((token) =>
        decideOperatorProfileProvenance(
          operatorId,
          sourceId,
          {
            decision,
            ...(provenanceReason.trim()
              ? { reason: provenanceReason.trim() }
              : {}),
          },
          token,
        ),
      );
      toast.success(`Profile source marked ${decision}`);
      setProvenanceReason("");
      resource.reload();
    } catch (caught) {
      toast.error("Profile source review failed", {
        description: errorMessageFor(caught),
      });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  const decideBmdc = async (
    decision: BmdcDecisionInput["decision"],
  ) => {
    if (busyRef.current) {
      return;
    }
    if (decision === "rejected" && bmdcReason.trim().length === 0) {
      toast.error("A BM&DC rejection reason is required.");
      return;
    }
    if (selectedDocumentIds.length === 0) {
      toast.error("Select at least one private verification document to review.");
      return;
    }
    if (decision === "officially_confirmed" && !canOfficiallyConfirm) {
      toast.error(
        "Authoritative BM&DC evidence, source/type, and review attestation are required.",
      );
      return;
    }
    busyRef.current = true;
    setBusy(`bmdc:${decision}`);
    try {
      await authorized((token) =>
        decideBmdcConfirmation(
          operatorId,
          {
            decision,
            evidenceSource: bmdcEvidenceSource,
            evidenceType: bmdcEvidenceType,
            verificationDocumentIds: selectedDocumentIds,
            ...(bmdcReason.trim() ? { reason: bmdcReason.trim() } : {}),
            ...(decision === "officially_confirmed"
              ? { authoritativeEvidenceReviewed: true }
              : {}),
          },
          token,
        ),
      );
      toast.success(
        decision === "officially_confirmed"
          ? "Authoritative BM&DC evidence confirmed"
          : decision === "internally_reviewed"
            ? "BM&DC internal review recorded"
            : "BM&DC evidence rejected",
      );
      setBmdcReason("");
      setBmdcAttested(false);
      resource.reload();
    } catch (caught) {
      toast.error("BM&DC evidence decision failed", {
        description: errorMessageFor(caught),
      });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  const changeAccount = async (action: "suspend" | "reactivate") => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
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
      busyRef.current = false;
      setBusy(null);
    }
  };

  const inspectAndDownload = async (document: VerificationDocument) => {
    if (documentBusyRef.current) {
      return;
    }
    documentBusyRef.current = true;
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
      documentBusyRef.current = false;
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
        skeleton={<DetailSkeleton label="Loading operator application…" />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Refreshing operator application…"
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
                  <Badge
                    variant="outline"
                    className={
                      resource.data.operator.bmdcRegistration
                        ?.confirmationStatus === "officially_confirmed"
                        ? "border-emerald-600/20 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-slate-50 text-slate-600"
                    }
                  >
                    BM&DC:{" "}
                    {resource.data.operator.bmdcRegistration?.confirmationStatus ??
                      "not_submitted"}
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
                    "Submitted",
                    resource.data.operator.verificationSubmittedAt
                      ? formatDateTime(
                          resource.data.operator.verificationSubmittedAt,
                        )
                      : "Not submitted",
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
                  [
                    "Last rejection reason",
                    resource.data.operator.verificationRejectionReason ??
                      "None recorded",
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
                    loading={busy === "suspend"}
                    onConfirm={() => void changeAccount("suspend")}
                  />
                ) : (
                  <ConfirmButton
                    label="Reactivate account"
                    confirmLabel="Reactivate operator"
                    description="The operator will regain access with their existing role."
                    variant="default"
                    loading={busy === "reactivate"}
                    onConfirm={() => void changeAccount("reactivate")}
                  />
                )}
              </div>
            </section>

            <section
              aria-labelledby="directory-review-heading"
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6"
            >
              <h2 id="directory-review-heading" className="font-heading text-lg font-bold text-slate-900">
                Real doctor directory review
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                This manual publication decision is separate from CareSync credential verification and BM&DC evidence review. Approval never changes BM&DC status. Demo profiles remain demo and cannot be promoted by self-service.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="outline">Record: {resource.data.operator.directoryRecordType}</Badge>
                <Badge variant="outline">Directory: {resource.data.operator.directoryReviewStatus}</Badge>
              </div>
              {resource.data.operator.directoryReadiness ? (
                <div className="mt-4 grid gap-3">
                  {([
                    ["Missing or unreviewed claims", resource.data.operator.directoryReadiness.missingClaims],
                    ["Stale claims", resource.data.operator.directoryReadiness.staleClaims],
                    ["Conflicting claims", resource.data.operator.directoryReadiness.conflictingClaims],
                  ] as const).map(([label, claims]) => (
                    <div key={label} className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
                      <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">{label}</p>
                      {claims.length > 0 ? (
                        <ul className="mt-1 list-disc pl-5 text-xs text-slate-700">
                          {claims.map((claim) => <li key={claim} className="break-all">{claim}</li>)}
                        </ul>
                      ) : <p className="mt-1 text-xs text-emerald-700">None</p>}
                    </div>
                  ))}
                  {resource.data.operator.directoryReadiness.potentialDuplicates?.length ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
                      <p className="text-xs font-semibold text-amber-900">Possible same-name directory records — inspect before approval</p>
                      <ul className="mt-1 list-disc pl-5 text-xs text-amber-900">
                        {resource.data.operator.directoryReadiness.potentialDuplicates.map((duplicate) => (
                          <li key={duplicate.userId}>{duplicate.name} · {duplicate.userId}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-4 space-y-2">
                <Label htmlFor="directory-review-reason">Directory decision reason (required)</Label>
                <Textarea
                  id="directory-review-reason"
                  value={directoryReason}
                  onChange={(event) => setDirectoryReason(event.target.value)}
                  maxLength={500}
                  className="min-h-20"
                  placeholder="Record the basis for this publication decision."
                />
              </div>
              {resource.data.operator.directoryReadiness?.potentialDuplicates?.length ? (
                <label className="mt-3 flex items-start gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={duplicateCheckCompleted}
                    onChange={(event) => setDuplicateCheckCompleted(event.target.checked)}
                    className="mt-1 size-4 rounded border-slate-300 text-emerald-600"
                  />
                  <span>I inspected the possible duplicate profiles and documented the resolution in the reason above.</span>
                </label>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={busy !== null || !resource.data.operator.directoryReadiness?.ready || resource.data.operator.verificationStatus !== "verified" || Boolean(resource.data.operator.directoryReadiness.potentialDuplicates?.length && !duplicateCheckCompleted)}
                  loading={busy === "directory:approved"}
                  onClick={() => void decideDirectory("approved")}
                >
                  {busy === "directory:approved" ? "Approving…" : "Approve real directory listing"}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={busy !== null}
                  loading={busy === "directory:rejected"}
                  onClick={() => void decideDirectory("rejected")}
                >
                  {busy === "directory:rejected" ? "Rejecting…" : "Reject directory listing"}
                </Button>
              </div>
              {resource.data.operator.directoryReviewHistory.length > 0 ? (
                <ol className="mt-4 grid gap-2">
                  {resource.data.operator.directoryReviewHistory.map((entry, index) => (
                    <li key={`${entry.decidedAt}-${index}`} className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">{entry.decision}</span> · {formatDateTime(entry.decidedAt)} · reviewer {entry.decidedBy} · {entry.reason}
                    </li>
                  ))}
                </ol>
              ) : null}
            </section>

            <section
              aria-labelledby="profile-provenance-heading"
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6"
            >
              <h2 id="profile-provenance-heading" className="font-heading text-lg font-bold text-slate-900">Field-level source review</h2>
              <p className="mt-1 text-sm text-slate-600">Review the exact claim, source type, HTTPS URL, locator, and check date. A URL does not itself verify a claim. Outdated or conflicting sources block publication.</p>
              {resource.data.operator.profileProvenance.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-slate-300 px-4 py-5 text-sm text-slate-500">No source references have been submitted.</p>
              ) : (
                <ul className="mt-4 grid gap-3">
                  {resource.data.operator.profileProvenance.map((source) => (
                    <li key={source.id} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{source.field} · {source.reviewStatus}{source.isStale ? " · stale by age" : ""}</p>
                        <Badge variant="outline">{source.sourceType}</Badge>
                      </div>
                      <p className="mt-1 break-all text-xs text-slate-700">Claim: {source.claimKey}</p>
                      <a href={source.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 block break-all text-xs text-emerald-800 underline">{source.sourceUrl}</a>
                      <p className="mt-1 text-xs text-slate-500">{source.pageLocator} · checked {formatDateTime(source.checkedAt)}</p>
                      {source.reviewReason ? <p className="mt-1 text-xs text-slate-600">Latest review note: {source.reviewReason}</p> : null}
                      {source.reviewHistory.length ? <ol className="mt-2 space-y-1 text-xs text-slate-500">{source.reviewHistory.map((entry, index) => <li key={`${entry.decidedAt}-${index}`}>{entry.decision} · {formatDateTime(entry.decidedAt)} · {entry.decidedBy}{entry.reason ? ` · ${entry.reason}` : ""}</li>)}</ol> : null}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button type="button" size="sm" loading={busy === `source:${source.id}`} disabled={busy !== null || source.isStale} onClick={() => void decideSource(source.id, "accepted")}>Accept source</Button>
                        <Button type="button" size="sm" variant="outline" loading={busy === `source:${source.id}`} disabled={busy !== null} onClick={() => void decideSource(source.id, "conflict")}>Mark conflict</Button>
                        <Button type="button" size="sm" variant="outline" loading={busy === `source:${source.id}`} disabled={busy !== null} onClick={() => void decideSource(source.id, "stale")}>Mark outdated</Button>
                        <Button type="button" size="sm" variant="destructive" loading={busy === `source:${source.id}`} disabled={busy !== null} onClick={() => void decideSource(source.id, "rejected")}>Reject source</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 space-y-2">
                <Label htmlFor="profile-source-review-reason">Source review reason (required when not accepting)</Label>
                <Textarea id="profile-source-review-reason" value={provenanceReason} onChange={(event) => setProvenanceReason(event.target.value)} maxLength={500} className="min-h-16" placeholder="Explain rejection, conflict, or staleness." />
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
                              {document.documentType}
                              {document.documentType === "medical_license"
                                ? " (required for approval)"
                                : ""}
                              {(BMDC_AUTHORITATIVE_DOCUMENT_TYPES as readonly string[]).includes(
                                document.documentType,
                              )
                                ? " (authoritative BM&DC evidence)"
                                : ""}{" "}
                              · {document.mimeType} · {document.sizeBytes} bytes
                              · {formatDateTime(document.createdAt)}
                            </span>
                          </span>
                        </label>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          loading={documentBusyId === document.id}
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

              {!hasMedicalLicense ? (
                <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Select at least one medical license document to enable
                  approval. Rejection remains available without documents.
                </p>
              ) : null}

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
                  disabled={busy !== null || !hasMedicalLicense}
                  loading={busy === "verified"}
                  onClick={() => void decide("verified")}
                >
                  <FileCheck2 aria-hidden="true" />
                  {busy === "verified" ? "Approving…" : "Approve verification"}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={busy !== null}
                  loading={busy === "rejected"}
                  onClick={() => void decide("rejected")}
                >
                  {busy === "rejected" ? "Rejecting…" : "Reject verification"}
                </Button>
              </div>
            </section>

            <section
              aria-labelledby="bmdc-review-heading"
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6"
            >
              <h2
                id="bmdc-review-heading"
                className="font-heading text-lg font-bold text-slate-900"
              >
                BM&DC registration review
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                CareSync is not BM&DC&apos;s official verification service and
                never queries BM&DC automatically. A registration number is not
                proof; official confirmation may only be recorded after
                inspecting authoritative BM&DC-issued evidence selected from
                the private documents above.
              </p>

              {(() => {
                const bmdc = resource.data.operator.bmdcRegistration;
                if (!bmdc) {
                  return (
                    <p className="mt-4 rounded-2xl border border-dashed border-slate-300 px-4 py-5 text-sm text-slate-500">
                      No BM&DC registration has been submitted by this doctor.
                    </p>
                  );
                }
                return (
                  <div className="mt-4 space-y-3">
                    <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        [
                          "BM&DC confirmation status",
                          bmdc.confirmationStatus,
                        ],
                        [
                          "Normalized registration number",
                          bmdc.normalizedNumber ?? "Not recorded",
                        ],
                        [
                          "Originally submitted",
                          bmdc.submittedOriginalNumber ?? "Not recorded",
                        ],
                        ["Evidence source", bmdc.evidenceSource ?? "None"],
                        ["Evidence type", bmdc.evidenceType ?? "None"],
                        [
                          "Reviewed documents",
                          String(bmdc.reviewedDocumentCount ?? 0),
                        ],
                        [
                          "Confirmed at",
                          bmdc.confirmedAt
                            ? formatDateTime(bmdc.confirmedAt)
                            : "Not confirmed",
                        ],
                        [
                          "Confirmed by",
                          bmdc.confirmedBy ?? "Not recorded",
                        ],
                        [
                          "Rejection reason",
                          bmdc.rejectionReason ?? "None recorded",
                        ],
                      ].map(([label, value]) => (
                        <div
                          key={label}
                          className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3"
                        >
                          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                            {label}
                          </dt>
                          <dd className="mt-1 break-words text-slate-800">
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {bmdc.reviewHistory.length > 0 ? (
                      <div>
                        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                          Review history
                        </p>
                        <ol className="mt-2 grid gap-2">
                          {bmdc.reviewHistory.map((entry, index) => (
                            <li
                              key={`${entry.decidedAt}-${index}`}
                              className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs text-slate-600"
                            >
                              <span className="font-semibold text-slate-800">
                                {entry.decision}
                              </span>{" "}
                              · {entry.evidenceSource} / {entry.evidenceType} ·{" "}
                              {entry.documentCount} document(s) ·{" "}
                              {formatDateTime(entry.decidedAt)}
                              {entry.decidedBy ? ` · ${entry.decidedBy}` : ""}
                              {entry.reason ? ` · ${entry.reason}` : ""}
                            </li>
                          ))}
                        </ol>
                      </div>
                    ) : null}
                  </div>
                );
              })()}

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="bmdc-evidence-source">Evidence source</Label>
                  <Select
                    id="bmdc-evidence-source"
                    value={bmdcEvidenceSource}
                    onChange={(event) =>
                      setBmdcEvidenceSource(
                        event.target.value as BmdcEvidenceSource,
                      )
                    }
                    disabled={busy !== null}
                  >
                    {BMDC_EVIDENCE_SOURCES.map((source) => (
                      <option key={source} value={source}>
                        {source}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bmdc-evidence-type">Evidence type</Label>
                  <Select
                    id="bmdc-evidence-type"
                    value={bmdcEvidenceType}
                    onChange={(event) =>
                      setBmdcEvidenceType(
                        event.target.value as BmdcEvidenceType,
                      )
                    }
                    disabled={busy !== null}
                  >
                    {BMDC_EVIDENCE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <Label htmlFor="bmdc-review-reason">
                  BM&DC evidence reason (required for BM&DC rejection)
                </Label>
                <Textarea
                  id="bmdc-review-reason"
                  value={bmdcReason}
                  onChange={(event) => setBmdcReason(event.target.value)}
                  maxLength={500}
                  className="min-h-20"
                  placeholder="Explain the evidence decision for the audit record."
                />
              </div>

              <label className="mt-3 flex items-start gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={bmdcAttested}
                  onChange={(event) => setBmdcAttested(event.target.checked)}
                  className="mt-1 size-4 rounded border-slate-300 text-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-500/20"
                />
                <span>
                  I inspected authoritative BM&DC-issued evidence for this
                  registration (required for official confirmation).
                </span>
              </label>

              {!hasAuthoritativeBmdcDocument ? (
                <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Select at least one BM&DC-issued certificate, verification
                  letter, or official portal record to enable official
                  confirmation. An operator-uploaded scan alone is not
                  authoritative evidence.
                </p>
              ) : null}

              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy !== null || selectedDocumentIds.length === 0}
                  loading={busy === "bmdc:internally_reviewed"}
                  onClick={() => void decideBmdc("internally_reviewed")}
                >
                  {busy === "bmdc:internally_reviewed"
                    ? "Recording…"
                    : "Record internal review"}
                </Button>
                <Button
                  type="button"
                  disabled={busy !== null || !canOfficiallyConfirm}
                  loading={busy === "bmdc:officially_confirmed"}
                  onClick={() => void decideBmdc("officially_confirmed")}
                >
                  <FileCheck2 aria-hidden="true" />
                  {busy === "bmdc:officially_confirmed"
                    ? "Confirming…"
                    : "Confirm authoritative evidence"}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={busy !== null || selectedDocumentIds.length === 0}
                  loading={busy === "bmdc:rejected"}
                  onClick={() => void decideBmdc("rejected")}
                >
                  {busy === "bmdc:rejected"
                    ? "Rejecting…"
                    : "Reject BM&DC evidence"}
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
