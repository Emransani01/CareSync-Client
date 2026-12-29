"use client";

import { useCallback, useRef, useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { downloadTextFile } from "@/lib/download";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import {
  downloadMyConsultationNote,
  listMyConsultationNotes,
} from "@/lib/api/consultation-notes";

interface PatientConsultationNotePanelProps {
  appointmentId: string;
}

/** Read-only patient consultation note panel: list notes for an appointment and download them.
 * Patients can only view/download notes written by their operator. No creation or editing.
 */
export function PatientConsultationNotePanel({
  appointmentId,
}: PatientConsultationNotePanelProps) {
  const authorized = useAuthorizedRequest();
  const [downloading, setDownloading] = useState(false);
  const downloadingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listMyConsultationNotes({ appointmentId, page: 1, limit: 5 }, token, { signal }),
      ),
    [authorized, appointmentId],
  );
  const notes = useApiResource(loader);
  const note = notes.data?.items[0] ?? null;

  const handleDownload = async () => {
    if (!note || downloadingRef.current) {
      return;
    }
    downloadingRef.current = true;
    setDownloading(true);
    setError(null);
    try {
      const text = await authorized((token) =>
        downloadMyConsultationNote(note.id, token),
      );
      downloadTextFile(`consultation-note-${note.id}.txt`, text);
      toast.success("Consultation note downloaded");
    } catch (caught) {
      const message = errorMessageFor(caught);
      setError(message);
      toast.error("Consultation note could not be downloaded", {
        description: message,
      });
    } finally {
      downloadingRef.current = false;
      setDownloading(false);
    }
  };

  return (
    <section
      aria-labelledby="patient-consultation-note-heading"
      className="rounded-2xl border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="patient-consultation-note-heading"
          className="font-heading text-base font-bold text-slate-900"
        >
          Consultation note
        </h3>
        <Badge variant="outline">{note ? "Available" : "None"}</Badge>
      </div>

      <div className="mt-3">
        <AsyncSection
          status={notes.status}
          error={notes.error}
          loadingLabel="Loading consultation note…"
          errorTitle="Consultation note could not be loaded"
          onRetry={notes.reload}
          isRefreshing={notes.isRefreshing}
          refreshingLabel="Refreshing consultation note…"
        >
          {note ? (
            <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5">
              <p className="text-xs text-slate-500">
                Last updated {formatDateTime(note.updatedAt)}
              </p>
              <p className="mt-1 text-sm whitespace-pre-wrap text-slate-700">
                {note.content}
              </p>
              {error ? (
                <p
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                >
                  {error}
                </p>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                loading={downloading}
                onClick={() => void handleDownload()}
              >
                <Download aria-hidden="true" />
                {downloading ? "Downloading…" : "Download note"}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              No consultation note has been written for this appointment yet.
            </p>
          )}
        </AsyncSection>
      </div>
    </section>
  );
}
