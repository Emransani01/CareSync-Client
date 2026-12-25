"use client";

import { useState } from "react";
import { z } from "zod";

import { Button, ButtonLink } from "@/components/ui/button";
import { apiRequest } from "@/lib/api/client";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";

import { DashboardPageHeader } from "../components/dashboard-page-header";

const previewSchema = z.object({
  success: z.literal(true),
  data: z.object({
    importId: z.string(),
    idempotent: z.boolean(),
    rows: z.array(
      z
        .object({
          rowNumber: z.number(),
          fullName: z.string(),
          bmdcRegistrationNumber: z.string(),
          errors: z.array(z.string()),
        })
        .passthrough(),
    ),
  }),
});

const resultSchema = z.object({
  success: z.literal(true),
  data: z.object({
    importId: z.string(),
    status: z.string(),
    imported: z.number().optional(),
    failed: z.number().optional(),
  }),
});

const historySchema = z.object({
  success: z.literal(true),
  data: z.object({
    history: z.array(
      z
        .object({
          _id: z.string().optional(),
          status: z.string().optional(),
          createdAt: z.string().optional(),
          rows: z.array(z.unknown()).optional(),
        })
        .passthrough(),
    ),
  }),
});

type ImportHistoryEntry = z.infer<typeof historySchema>["data"]["history"][number];

const MAX_CSV_BYTES = 1_048_576;

export function AdminDoctorDirectoryImport() {
  const authorized = useAuthorizedRequest();
  const [csv, setCsv] = useState("");
  const [preview, setPreview] =
    useState<z.infer<typeof previewSchema>["data"]>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<ImportHistoryEntry[]>([]);

  async function loadHistory() {
    const response = await authorized((token) =>
      apiRequest("/admin/doctor-directory-imports/history", {
        schema: historySchema,
        headers: { authorization: `Bearer ${token}` },
      }),
    );
    setHistory(response.data.history);
  }

  async function makePreview() {
    setBusy(true);
    setMessage("");
    try {
      const response = await authorized((token) =>
        apiRequest("/admin/doctor-directory-imports/preview", {
          method: "POST",
          body: { csv },
          schema: previewSchema,
          headers: { authorization: `Bearer ${token}` },
        }),
      );
      setPreview(response.data);
      setMessage(
        response.data.idempotent
          ? "This file was already previewed; existing import results are shown."
          : "Preview ready. Invalid rows will not be imported.",
      );
      await loadHistory();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Preview failed. Retry the upload.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!preview || busy) {
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const response = await authorized((token) =>
        apiRequest(
          `/admin/doctor-directory-imports/${encodeURIComponent(preview.importId)}/confirm`,
          {
            method: "POST",
            body: {},
            schema: resultSchema,
            headers: { authorization: `Bearer ${token}` },
          },
        ),
      );
      setMessage(
        `Import ${response.data.status}: ${response.data.imported ?? 0} imported, ${response.data.failed ?? 0} failed. All imported candidates remain pending.`,
      );
      await loadHistory();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Import failed. You can retry safely.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function selectFile(file: File | undefined) {
    if (!file) {
      return;
    }
    if (
      file.size > MAX_CSV_BYTES ||
      (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv")
    ) {
      setMessage("Choose a CSV file no larger than 1 MiB.");
      return;
    }

    setCsv(await file.text());
    setPreview(undefined);
    setMessage(`${file.name} selected.`);
  }

  return (
    <section className="space-y-6">
      <DashboardPageHeader
        eyebrow="Admin platform"
        title="Doctor directory import"
        description="Import authorized source records as pending directory candidates. This does not create or verify doctor accounts."
      />

      <div className="space-y-4 rounded-xl border p-5">
        <ButtonLink href="/dashboard/admin/operators" variant="outline">
          Open doctor verification queue
        </ButtonLink>
        <ButtonLink
          href="/dashboard/admin/doctor-directory-candidates"
          variant="outline"
        >
          Review imported candidates
        </ButtonLink>
        <p className="text-sm text-muted-foreground">
          Use the documented CSV template. Maximum upload size is 1 MiB and 500
          rows. Source and last-verified date are required.
        </p>

        <input
          aria-label="Doctor directory CSV file"
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(event) => void selectFile(event.target.files?.[0])}
        />

        <div className="flex gap-3">
          <Button
            type="button"
            disabled={busy || !csv}
            onClick={() => void makePreview()}
          >
            {busy ? "Working…" : "Validate and preview"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={
              busy || !preview || preview.rows.every((row) => row.errors.length > 0)
            }
            onClick={() => void confirm()}
          >
            Import valid rows
          </Button>
        </div>

        {message ? (
          <p role="status" className="text-sm">
            {message}
          </p>
        ) : null}

        {preview ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Name</th>
                  <th>BM&amp;DC number</th>
                  <th>Validation</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr key={row.rowNumber} className="border-t">
                    <td>{row.rowNumber}</td>
                    <td>{row.fullName || "—"}</td>
                    <td>{row.bmdcRegistrationNumber || "—"}</td>
                    <td>
                      {row.errors.length
                        ? row.errors.join(" ")
                        : "Ready (pending review)"}
                    </td>
                  </tr>
                ))}
                {!preview.rows.length ? (
                  <tr>
                    <td colSpan={4}>No records in this file.</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

      <div className="rounded-xl border p-5">
        <h2 className="font-semibold">Import history</h2>
        <button
          className="mt-3 underline"
          type="button"
          disabled={busy}
          onClick={() =>
            void loadHistory().catch(() =>
              setMessage("Could not load import history. Retry."),
            )
          }
        >
          Refresh history
        </button>
        {!history.length ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No import history loaded yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {history.map((item, index) => (
              <li
                className="border-t pt-2 text-sm"
                key={item._id ?? index}
              >
                Status: {item.status ?? "unknown"} ·{" "}
                {item.createdAt
                  ? new Date(item.createdAt).toLocaleString()
                  : "date unavailable"}{" "}
                · {item.rows?.length ?? 0} rows
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Imported records are not a complete Bangladesh doctor directory.
        Account linking is not supported. Credential and BM&amp;DC verification
        remain separate admin-only decisions.
      </p>
    </section>
  );
}
