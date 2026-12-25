"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createOperatorConsultationNote,
  downloadOperatorConsultationNote,
  listOperatorConsultationNotes,
  updateOperatorConsultationNote,
} from "@/lib/api/operator-clinical";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { downloadTextFile } from "@/lib/download";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";

interface ConsultationNotePanelProps {
  appointmentId: string;
  canWrite: boolean;
}

/** One updatable consultation note per appointment, with audited download. */
export function ConsultationNotePanel({
  appointmentId,
  canWrite,
}: ConsultationNotePanelProps) {
  const authorized = useAuthorizedRequest();
  const [pending, setPending] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const downloadingRef = useRef(false);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listOperatorConsultationNotes(
          { appointmentId, page: 1, limit: 5 },
          token,
          { signal },
        ),
      ),
    [authorized, appointmentId],
  );
  const notes = useApiResource(loader);
  const note = notes.data?.items[0] ?? null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }
    const form = event.currentTarget;
    const content = String(new FormData(form).get("content") ?? "").trim();
    if (!content) {
      setError("Write the consultation note before saving.");
      return;
    }
    submittingRef.current = true;
    setPending(true);
    setError(null);
    try {
      await authorized((token) =>
        note
          ? updateOperatorConsultationNote(note.id, content, token)
          : createOperatorConsultationNote(appointmentId, content, token),
      );
      toast.success(note ? "Consultation note updated" : "Consultation note saved");
      notes.reload();
    } catch (caught) {
      const message = errorMessageFor(caught);
      setError(message);
      toast.error("Consultation note could not be saved", {
        description: message,
      });
    } finally {
      submittingRef.current = false;
      setPending(false);
    }
  };

  const handleDownload = async () => {
    if (!note || downloadingRef.current) {
      return;
    }
    downloadingRef.current = true;
    setDownloading(true);
    try {
      const text = await authorized((token) =>
        downloadOperatorConsultationNote(note.id, token),
      );
      downloadTextFile(`consultation-note-${note.id}.txt`, text);
      toast.success("Consultation note downloaded");
    } catch (caught) {
      toast.error("Consultation note could not be downloaded", {
        description: errorMessageFor(caught),
      });
    } finally {
      downloadingRef.current = false;
      setDownloading(false);
    }
  };

  return (
    <section
      aria-labelledby="consultation-note-heading"
      className="rounded-2xl border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="consultation-note-heading"
          className="font-heading text-base font-bold text-slate-900"
        >
          Consultation note
        </h3>
        <Badge variant="outline">{note ? "Saved" : "Not written"}</Badge>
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

      {canWrite ? (
        <form
          noValidate
          onSubmit={(event) => void handleSubmit(event)}
          className="mt-4 space-y-2"
        >
          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {error}
            </p>
          ) : null}
          <Label htmlFor="consultation-note-content">
            {note ? "Update note" : "Write note"}
          </Label>
          <Textarea
            key={note?.id ?? "new-note"}
            id="consultation-note-content"
            name="content"
            className="min-h-24"
            maxLength={10_000}
            defaultValue={note?.content ?? ""}
            placeholder="Assessment, plan, and anything the patient should know."
          />
          <Button type="submit" size="sm" loading={pending}>
            {pending ? "Saving…" : note ? "Update note" : "Save note"}
          </Button>
        </form>
      ) : (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Start the consultation before writing a consultation note.
        </p>
      )}
    </section>
  );
}
