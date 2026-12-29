import { z } from "zod";

import { apiRequest, apiText } from "./client";

/**
 * Consultation note schema (mirrors the Server DTO).
 */
export const consultationNoteSchema = z.object({
  id: z.string(),
  appointmentId: z.string(),
  patientId: z.string(),
  operatorId: z.string(),
  content: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ConsultationNote = z.infer<typeof consultationNoteSchema>;

const consultationNoteListResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    items: z.array(consultationNoteSchema),
    pagination: z.object({
      page: z.number(),
      limit: z.number(),
      totalItems: z.number(),
      totalPages: z.number(),
      hasNextPage: z.boolean(),
      hasPreviousPage: z.boolean(),
    }),
  }),
});

/**
 * Lists consultation notes belonging to the authenticated patient.
 * Each note is scoped to the patient's own appointments.
 */
export async function listMyConsultationNotes(
  query: { appointmentId?: string; page?: number; limit?: number },
  accessToken: string,
  options: { signal?: AbortSignal } = {},
) {
  const response = await apiRequest("/consultation-notes", {
    schema: consultationNoteListResponseSchema,
    query: { ...query },
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

/**
 * Downloads a consultation note as plain text for the authenticated patient.
 * Ownership is enforced on the server – only the note's patient may download it.
 */
export async function downloadMyConsultationNote(
  noteId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<string> {
  return apiText(
    `/consultation-notes/${encodeURIComponent(noteId)}/download`,
    {
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
}
