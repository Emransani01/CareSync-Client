"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { Button, ButtonLink } from "@/components/ui/button";
import { apiRequest } from "@/lib/api/client";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";

import { DashboardPageHeader } from "../components/dashboard-page-header";

const candidateSchema = z
  .object({
    _id: z.string(),
    fullName: z.string(),
    bmdcRegistrationNumber: z.string(),
    bmdcRegistrationNumberOriginal: z.string().optional(),
    bmdcEvidenceReferences: z.array(z.string()).default([]),
    qualifications: z.array(z.string()),
    specialties: z.array(z.string()),
    hospitalOrClinic: z.string().optional(),
    city: z.string().optional(),
    upazila: z.string().optional(),
    division: z.string().optional(),
    district: z.string().optional(),
    address: z.string().optional(),
    contact: z.string().optional(),
    dataSource: z.string(),
    sourceReference: z.string(),
    lastVerifiedDate: z.string(),
    verificationStatus: z.enum(["pending", "verified", "rejected"]),
    reviewStatus: z.enum(["pending", "approved", "rejected"]),
    reviewHistory: z
      .array(
        z.object({
          decision: z.enum(["approved", "rejected"]),
          reason: z.string(),
          decidedBy: z.string(),
          decidedAt: z.string(),
        }),
      )
      .default([]),
  })
  .passthrough();

type Candidate = z.infer<typeof candidateSchema>;

const listSchema = z.object({
  success: z.literal(true),
  data: z.object({ candidates: z.array(candidateSchema) }),
});

const decisionSchema = z.object({
  success: z.literal(true),
  data: z.object({ candidate: candidateSchema }),
});

export function AdminDoctorDirectoryCandidates() {
  const authorized = useAuthorizedRequest();
  const [items, setItems] = useState<Candidate[]>([]);
  const [selected, setSelected] = useState<Candidate>();
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await authorized((token) =>
        apiRequest(
          "/admin/doctor-directory-imports/candidates?status=pending",
          {
            schema: listSchema,
            headers: { authorization: `Bearer ${token}` },
          },
        ),
      );
      setItems(response.data.candidates);
      setSelected((current) =>
        current
          ? response.data.candidates.find((item) => item._id === current._id)
          : undefined,
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not load candidates.",
      );
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  async function decide(decision: "approved" | "rejected") {
    if (!selected || busy || reason.trim().length < 3) {
      return;
    }

    const actionLabel = decision === "approved" ? "approve" : "reject";
    if (
      !window.confirm(
        `Confirm ${actionLabel} of ${selected.fullName}? This will not verify or publish a doctor account.`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      await authorized((token) =>
        apiRequest(
          `/admin/doctor-directory-imports/candidates/${encodeURIComponent(selected._id)}/decision`,
          {
            method: "PATCH",
            body: { decision, reason: reason.trim() },
            schema: decisionSchema,
            headers: { authorization: `Bearer ${token}` },
          },
        ),
      );
      setNotice(
        `Candidate ${decision}. This decision does not verify an operator account or publish a directory listing.`,
      );
      setSelected(undefined);
      setReason("");
      await refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Decision failed. Refresh and retry.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      <DashboardPageHeader
        eyebrow="Admin platform"
        title="Imported candidate review"
        description="Review source-attributed candidates separately from operator credential verification and directory publication."
      />
      <ButtonLink
        href="/dashboard/admin/doctor-directory-import"
        variant="outline"
      >
        Back to CSV import
      </ButtonLink>

      {notice ? (
        <p role="status" className="rounded-md border p-3 text-sm">
          {notice}
        </p>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="rounded-md border border-destructive p-3 text-sm"
        >
          {error}{" "}
          <Button
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void refresh()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {loading ? (
        <p role="status">Loading candidates…</p>
      ) : !error && items.length === 0 ? (
        <p className="rounded-xl border p-5">
          No pending imported candidates.
        </p>
      ) : null}

      {!loading && items.length > 0 ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <ul className="space-y-2">
            {items.map((candidate) => (
              <li key={candidate._id}>
                <button
                  type="button"
                  className="w-full rounded-xl border p-4 text-left hover:bg-muted"
                  aria-pressed={selected?._id === candidate._id}
                  onClick={() => {
                    setSelected(candidate);
                    setReason("");
                  }}
                >
                  <span className="block font-semibold">
                    {candidate.fullName}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    BM&amp;DC {candidate.bmdcRegistrationNumber} · pending
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {selected ? (
            <article className="space-y-4 rounded-xl border p-5">
              <h2 className="text-lg font-semibold">{selected.fullName}</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
                <dt>BM&amp;DC registration</dt>
                <dd>
                  {selected.bmdcRegistrationNumberOriginal ||
                    selected.bmdcRegistrationNumber}{" "}
                  (normalized: {selected.bmdcRegistrationNumber}; not confirmed
                  by this decision)
                </dd>
                <dt>BM&amp;DC evidence references</dt>
                <dd>
                  {selected.bmdcEvidenceReferences.length ? (
                    selected.bmdcEvidenceReferences.map((url) => (
                      <a
                        key={url}
                        className="mr-2 underline"
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {url}
                      </a>
                    ))
                  ) : (
                    "None supplied"
                  )}
                </dd>
                <dt>Qualifications</dt>
                <dd>
                  {selected.qualifications.join(", ") || "Not supplied"}
                </dd>
                <dt>Specialties</dt>
                <dd>{selected.specialties.join(", ") || "Not supplied"}</dd>
                <dt>Hospital/clinic</dt>
                <dd>{selected.hospitalOrClinic || "Not supplied"}</dd>
                <dt>Location</dt>
                <dd>
                  {[
                    selected.upazila,
                    selected.city,
                    selected.district,
                    selected.division,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Not supplied"}
                </dd>
                <dt>Address</dt>
                <dd>{selected.address || "Not supplied"}</dd>
                <dt>Contact</dt>
                <dd>{selected.contact || "Not supplied"}</dd>
                <dt>Source</dt>
                <dd>{selected.dataSource}</dd>
                <dt>Source reference</dt>
                <dd>
                  <a
                    className="underline"
                    href={selected.sourceReference}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {selected.sourceReference}
                  </a>
                </dd>
                <dt>Source checked</dt>
                <dd>{selected.lastVerifiedDate}</dd>
                <dt>Credential verification</dt>
                <dd>{selected.verificationStatus} (unchanged)</dd>
              </dl>

              {selected.reviewHistory.length > 0 ? (
                <div>
                  <h3 className="font-medium">Decision history</h3>
                  <ul>
                    {selected.reviewHistory.map((entry, index) => (
                      <li key={`${entry.decidedAt}-${index}`}>
                        {entry.decision} · {entry.decidedAt} · {entry.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <label
                className="block text-sm font-medium"
                htmlFor="candidate-decision-reason"
              >
                Decision reason
              </label>
              <textarea
                id="candidate-decision-reason"
                className="min-h-24 w-full rounded-md border bg-background p-3"
                maxLength={500}
                value={reason}
                disabled={busy}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Required; explain the evidence review decision."
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={busy || reason.trim().length < 3}
                  onClick={() => void decide("approved")}
                >
                  {busy ? "Saving…" : "Approve candidate"}
                </Button>
                <Button
                  variant="destructive"
                  disabled={busy || reason.trim().length < 3}
                  onClick={() => void decide("rejected")}
                >
                  {busy ? "Saving…" : "Reject candidate"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Approval means candidate review only. It never sets credential
                verification, confirms BM&amp;DC evidence, links an account, or
                publishes a public listing.
              </p>
            </article>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
