"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createOperatorClinicalRecord,
  listOperatorClinicalRecords,
  SYMPTOM_SEVERITIES,
  type ClinicalRecordType,
  type SymptomSeverity,
} from "@/lib/api/operator-clinical";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";

interface ClinicalRecordsPanelProps {
  patientId: string;
  appointmentId: string;
}

/** Patient medical history and symptom logs for the selected consultation. */
export function ClinicalRecordsPanel({
  patientId,
  appointmentId,
}: ClinicalRecordsPanelProps) {
  const authorized = useAuthorizedRequest();
  const [pending, setPending] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [recordType, setRecordType] =
    useState<ClinicalRecordType>("medical_history");
  const [severity, setSeverity] = useState<SymptomSeverity | "">("");

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listOperatorClinicalRecords(
          patientId,
          { page: 1, limit: 20 },
          token,
          { signal },
        ),
      ),
    [authorized, patientId],
  );
  const records = useApiResource(loader);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const symptomsText = String(formData.get("symptoms") ?? "").trim();
    const symptoms = symptomsText
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    if (!title) {
      setError("A record title is required.");
      return;
    }
    if (recordType === "symptom_log" && symptoms.length === 0) {
      setError("A symptom log needs at least one symptom.");
      return;
    }
    submittingRef.current = true;
    setPending(true);
    setError(null);
    try {
      await authorized((token) =>
        createOperatorClinicalRecord(
          patientId,
          {
            recordType,
            title,
            ...(description ? { description } : {}),
            ...(symptoms.length > 0 ? { symptoms } : {}),
            ...(recordType === "symptom_log" && severity
              ? { severity }
              : {}),
            appointmentId,
          },
          token,
        ),
      );
      toast.success("Clinical record added");
      form.reset();
      setSeverity("");
      records.reload();
    } catch (caught) {
      const message = errorMessageFor(caught);
      setError(message);
      toast.error("Clinical record could not be added", {
        description: message,
      });
    } finally {
      submittingRef.current = false;
      setPending(false);
    }
  };

  return (
    <section
      aria-labelledby="clinical-records-heading"
      className="rounded-2xl border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="clinical-records-heading"
          className="font-heading text-base font-bold text-slate-900"
        >
          Medical history & symptom logs
        </h3>
        <Badge variant="outline">Patient {patientId.slice(-8)}</Badge>
      </div>

      <div className="mt-3">
        <AsyncSection
          status={records.status}
          error={records.error}
          isEmpty={records.data?.items.length === 0}
          loadingLabel="Loading patient records…"
          errorTitle="Patient records could not be loaded"
          emptyTitle="No clinical records yet"
          emptyDescription="Add a medical-history entry or symptom log below."
          onRetry={records.reload}
          isRefreshing={records.isRefreshing}
          refreshingLabel="Refreshing patient records…"
        >
          {records.data ? (
            <ul className="grid gap-2">
              {records.data.items.map((record) => (
                <li
                  key={record.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {record.title}
                    </p>
                    <Badge variant="outline">
                      {record.recordType === "symptom_log"
                        ? "Symptom log"
                        : "Medical history"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatDateTime(record.createdAt)} · by{" "}
                    {record.recordedByRole}
                    {record.severity ? ` · severity ${record.severity}` : ""}
                  </p>
                  {record.description ? (
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {record.description}
                    </p>
                  ) : null}
                  {record.symptoms.length > 0 ? (
                    <p className="mt-1 text-xs text-slate-600">
                      Symptoms: {record.symptoms.join(", ")}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </AsyncSection>
      </div>

      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className="mt-4 grid gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3"
      >
        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {error}
          </p>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="record-type">Record type</Label>
            <Select
              id="record-type"
              value={recordType}
              onChange={(event) =>
                setRecordType(event.target.value as ClinicalRecordType)
              }
            >
              <option value="medical_history">Medical history</option>
              <option value="symptom_log">Symptom log</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="record-title">Title</Label>
            <Input
              id="record-title"
              name="title"
              maxLength={200}
              placeholder="e.g. Hypertension history"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="record-description">Description</Label>
          <Textarea
            id="record-description"
            name="description"
            className="min-h-20"
            maxLength={5000}
            placeholder="Relevant clinical details"
          />
        </div>
        {recordType === "symptom_log" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="record-symptoms">
                Symptoms (comma separated)
              </Label>
              <Input
                id="record-symptoms"
                name="symptoms"
                placeholder="Headache, nausea"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="record-severity">Severity</Label>
              <Select
                id="record-severity"
                value={severity}
                onChange={(event) =>
                  setSeverity(event.target.value as SymptomSeverity | "")
                }
              >
                <option value="">Not specified</option>
                {SYMPTOM_SEVERITIES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        ) : null}
        <div>
          <Button type="submit" size="sm" loading={pending}>
            {pending ? "Adding…" : "Add clinical record"}
          </Button>
        </div>
      </form>
    </section>
  );
}
