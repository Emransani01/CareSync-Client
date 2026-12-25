"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createOperatorPrescription,
  listOperatorPrescriptions,
} from "@/lib/api/operator-clinical";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { dhakaDateTimeToIso } from "@/lib/scheduling/dhaka-time";

interface MedicationRow {
  key: number;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

function emptyRow(key: number): MedicationRow {
  return {
    key,
    name: "",
    dosage: "",
    frequency: "",
    duration: "",
    instructions: "",
  };
}

interface PrescriptionPanelProps {
  appointmentId: string;
  canIssue: boolean;
}

/** Digital prescriptions issued for the selected consultation. */
export function PrescriptionPanel({
  appointmentId,
  canIssue,
}: PrescriptionPanelProps) {
  const authorized = useAuthorizedRequest();
  const [pending, setPending] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<MedicationRow[]>([emptyRow(1)]);
  const [nextKey, setNextKey] = useState(2);
  const [followUpDate, setFollowUpDate] = useState("");

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listOperatorPrescriptions(
          { appointmentId, page: 1, limit: 20 },
          token,
          { signal },
        ),
      ),
    [authorized, appointmentId],
  );
  const prescriptions = useApiResource(loader);

  const updateRow = (
    key: number,
    field: keyof Omit<MedicationRow, "key">,
    value: string,
  ) => {
    setRows((previous) =>
      previous.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    const medications = rows
      .filter(
        (row) =>
          row.name.trim() && row.dosage.trim() && row.frequency.trim(),
      )
      .map((row) => ({
        name: row.name.trim(),
        dosage: row.dosage.trim(),
        frequency: row.frequency.trim(),
        ...(row.duration.trim() ? { duration: row.duration.trim() } : {}),
        ...(row.instructions.trim()
          ? { instructions: row.instructions.trim() }
          : {}),
      }));
    if (medications.length === 0) {
      setError("Add at least one medication with name, dosage, and frequency.");
      return;
    }
    const followUpAt = followUpDate
      ? dhakaDateTimeToIso(followUpDate, "09:00")
      : null;
    if (followUpDate && !followUpAt) {
      setError("Enter a valid follow-up date.");
      return;
    }

    submittingRef.current = true;
    setPending(true);
    setError(null);
    try {
      await authorized((token) =>
        createOperatorPrescription(
          appointmentId,
          {
            medications,
            ...(String(formData.get("diagnosis") ?? "").trim()
              ? { diagnosis: String(formData.get("diagnosis")).trim() }
              : {}),
            ...(String(formData.get("advice") ?? "").trim()
              ? { advice: String(formData.get("advice")).trim() }
              : {}),
            ...(followUpAt ? { followUpAt } : {}),
          },
          token,
        ),
      );
      toast.success("Prescription issued");
      form.reset();
      setRows([emptyRow(nextKey)]);
      setNextKey((value) => value + 1);
      setFollowUpDate("");
      prescriptions.reload();
    } catch (caught) {
      const message = errorMessageFor(caught);
      setError(message);
      toast.error("Prescription could not be issued", {
        description: message,
      });
    } finally {
      submittingRef.current = false;
      setPending(false);
    }
  };

  return (
    <section
      aria-labelledby="prescriptions-heading"
      className="rounded-2xl border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="prescriptions-heading"
          className="font-heading text-base font-bold text-slate-900"
        >
          Digital prescriptions
        </h3>
        <Badge variant="outline">
          {prescriptions.data?.items.length ?? 0} issued
        </Badge>
      </div>

      <div className="mt-3">
        <AsyncSection
          status={prescriptions.status}
          error={prescriptions.error}
          isEmpty={prescriptions.data?.items.length === 0}
          loadingLabel="Loading prescriptions…"
          errorTitle="Prescriptions could not be loaded"
          emptyTitle="No prescriptions issued"
          emptyDescription="Issue a prescription during or after the consultation."
          onRetry={prescriptions.reload}
          isRefreshing={prescriptions.isRefreshing}
          refreshingLabel="Refreshing prescriptions…"
        >
          {prescriptions.data ? (
            <ul className="grid gap-2">
              {prescriptions.data.items.map((prescription) => (
                <li
                  key={prescription.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {prescription.diagnosis ?? "Prescription"}
                    </p>
                    <span className="text-xs text-slate-500">
                      {formatDateTime(prescription.issuedAt)}
                    </span>
                  </div>
                  <ul className="mt-1 grid gap-0.5 text-xs text-slate-600">
                    {prescription.medications.map((medication, index) => (
                      <li key={`${prescription.id}-${index}`}>
                        <span className="font-medium">{medication.name}</span>{" "}
                        · {medication.dosage} · {medication.frequency}
                        {medication.duration
                          ? ` · ${medication.duration}`
                          : ""}
                        {medication.instructions
                          ? ` · ${medication.instructions}`
                          : ""}
                      </li>
                    ))}
                  </ul>
                  {prescription.advice ? (
                    <p className="mt-1 text-xs text-slate-500">
                      Advice: {prescription.advice}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </AsyncSection>
      </div>

      {canIssue ? (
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
              <Label htmlFor="prescription-diagnosis">Diagnosis</Label>
              <Input
                id="prescription-diagnosis"
                name="diagnosis"
                maxLength={1000}
                placeholder="Optional working diagnosis"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prescription-follow-up">Follow-up date</Label>
              <Input
                id="prescription-follow-up"
                type="date"
                value={followUpDate}
                onChange={(event) => setFollowUpDate(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-700">Medications</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setRows((previous) => [...previous, emptyRow(nextKey)]);
                  setNextKey((value) => value + 1);
                }}
              >
                <Plus aria-hidden="true" />
                Add medication
              </Button>
            </div>
            {rows.map((row, index) => (
              <fieldset
                key={row.key}
                className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2"
              >
                <legend className="px-1 text-xs font-semibold text-slate-500">
                  Medication {index + 1}
                </legend>
                <div className="space-y-1">
                  <Label htmlFor={`med-name-${row.key}`}>Name</Label>
                  <Input
                    id={`med-name-${row.key}`}
                    value={row.name}
                    onChange={(event) =>
                      updateRow(row.key, "name", event.target.value)
                    }
                    maxLength={200}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`med-dosage-${row.key}`}>Dosage</Label>
                  <Input
                    id={`med-dosage-${row.key}`}
                    value={row.dosage}
                    onChange={(event) =>
                      updateRow(row.key, "dosage", event.target.value)
                    }
                    maxLength={100}
                    placeholder="500 mg"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`med-frequency-${row.key}`}>Frequency</Label>
                  <Input
                    id={`med-frequency-${row.key}`}
                    value={row.frequency}
                    onChange={(event) =>
                      updateRow(row.key, "frequency", event.target.value)
                    }
                    maxLength={100}
                    placeholder="Twice daily"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`med-duration-${row.key}`}>Duration</Label>
                  <Input
                    id={`med-duration-${row.key}`}
                    value={row.duration}
                    onChange={(event) =>
                      updateRow(row.key, "duration", event.target.value)
                    }
                    maxLength={100}
                    placeholder="7 days"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor={`med-instructions-${row.key}`}>
                    Instructions
                  </Label>
                  <Input
                    id={`med-instructions-${row.key}`}
                    value={row.instructions}
                    onChange={(event) =>
                      updateRow(row.key, "instructions", event.target.value)
                    }
                    maxLength={500}
                    placeholder="After food"
                  />
                </div>
                {rows.length > 1 ? (
                  <div className="sm:col-span-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setRows((previous) =>
                          previous.filter((item) => item.key !== row.key),
                        )
                      }
                    >
                      <Trash2 aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                ) : null}
              </fieldset>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prescription-advice">Advice</Label>
            <Textarea
              id="prescription-advice"
              name="advice"
              className="min-h-16"
              maxLength={2000}
              placeholder="Optional general advice"
            />
          </div>

          <div>
            <Button type="submit" size="sm" loading={pending}>
              {pending ? "Issuing…" : "Issue prescription"}
            </Button>
          </div>
        </form>
      ) : (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Start the consultation before issuing a prescription.
        </p>
      )}
    </section>
  );
}
