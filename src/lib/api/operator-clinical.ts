import { z } from "zod";

import { apiRequest, apiText } from "./client";
import { paginationSchema } from "./pagination";

/**
 * Operator clinical workflow contract: patient clinical records, digital
 * prescriptions, and consultation notes
 * (server/src/routes/clinicalRecords.routes.ts, prescriptions.routes.ts,
 * consultationNotes.routes.ts).
 */

export const CLINICAL_RECORD_TYPES = [
  "medical_history",
  "symptom_log",
] as const;
export type ClinicalRecordType = (typeof CLINICAL_RECORD_TYPES)[number];

export const SYMPTOM_SEVERITIES = ["mild", "moderate", "severe"] as const;
export type SymptomSeverity = (typeof SYMPTOM_SEVERITIES)[number];

export const clinicalRecordSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  appointmentId: z.string().optional(),
  recordedBy: z.string(),
  recordedByRole: z.enum(["patient", "operator"]),
  recordType: z.enum(CLINICAL_RECORD_TYPES),
  title: z.string(),
  description: z.string().optional(),
  symptoms: z.array(z.string()),
  severity: z.enum(SYMPTOM_SEVERITIES).optional(),
  onsetAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ClinicalRecord = z.infer<typeof clinicalRecordSchema>;

const clinicalRecordListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(clinicalRecordSchema),
    pagination: paginationSchema,
  }),
});

const clinicalRecordResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ record: clinicalRecordSchema }),
});

export interface ClinicalRecordCreateInput {
  recordType: ClinicalRecordType;
  title: string;
  description?: string;
  symptoms?: string[];
  severity?: SymptomSeverity;
  onsetAt?: string;
  appointmentId?: string;
}

export async function listOperatorClinicalRecords(
  patientId: string,
  query: { recordType?: ClinicalRecordType; page?: number; limit?: number },
  accessToken: string,
  options: { signal?: AbortSignal } = {},
) {
  const response = await apiRequest(
    `/operators/me/patients/${encodeURIComponent(patientId)}/clinical-records`,
    {
      schema: clinicalRecordListResponseSchema,
      query: { ...query },
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data;
}

export async function createOperatorClinicalRecord(
  patientId: string,
  input: ClinicalRecordCreateInput,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<ClinicalRecord> {
  const response = await apiRequest(
    `/operators/me/patients/${encodeURIComponent(patientId)}/clinical-records`,
    {
      method: "POST",
      body: input,
      schema: clinicalRecordResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.record;
}

export async function getOperatorClinicalRecord(
  recordId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<ClinicalRecord> {
  const response = await apiRequest(
    `/operators/me/clinical-records/${encodeURIComponent(recordId)}`,
    {
      schema: clinicalRecordResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.record;
}

export const prescriptionMedicationSchema = z.object({
  name: z.string(),
  dosage: z.string(),
  frequency: z.string(),
  duration: z.string().optional(),
  instructions: z.string().optional(),
});

export type PrescriptionMedication = z.infer<
  typeof prescriptionMedicationSchema
>;

export const prescriptionSchema = z.object({
  id: z.string(),
  appointmentId: z.string(),
  patientId: z.string(),
  operatorId: z.string(),
  clinicId: z.string(),
  departmentId: z.string(),
  diagnosis: z.string().optional(),
  medications: z.array(prescriptionMedicationSchema),
  advice: z.string().optional(),
  followUpAt: z.string().optional(),
  issuedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Prescription = z.infer<typeof prescriptionSchema>;

const prescriptionListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(prescriptionSchema),
    pagination: paginationSchema,
  }),
});

const prescriptionResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ prescription: prescriptionSchema }),
});

export interface PrescriptionCreateInput {
  diagnosis?: string;
  medications: PrescriptionMedication[];
  advice?: string;
  followUpAt?: string;
}

export async function createOperatorPrescription(
  appointmentId: string,
  input: PrescriptionCreateInput,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<Prescription> {
  const response = await apiRequest(
    `/operators/me/appointments/${encodeURIComponent(appointmentId)}/prescriptions`,
    {
      method: "POST",
      body: input,
      schema: prescriptionResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.prescription;
}

export async function listOperatorPrescriptions(
  query: { appointmentId?: string; page?: number; limit?: number },
  accessToken: string,
  options: { signal?: AbortSignal } = {},
) {
  const response = await apiRequest("/operators/me/prescriptions", {
    schema: prescriptionListResponseSchema,
    query: { ...query },
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function getOperatorPrescription(
  prescriptionId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<Prescription> {
  const response = await apiRequest(
    `/operators/me/prescriptions/${encodeURIComponent(prescriptionId)}`,
    {
      schema: prescriptionResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.prescription;
}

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
  success: z.literal(true),
  data: z.object({
    items: z.array(consultationNoteSchema),
    pagination: paginationSchema,
  }),
});

const consultationNoteResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ note: consultationNoteSchema }),
});

export async function createOperatorConsultationNote(
  appointmentId: string,
  content: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<ConsultationNote> {
  const response = await apiRequest(
    `/operators/me/appointments/${encodeURIComponent(appointmentId)}/consultation-notes`,
    {
      method: "POST",
      body: { content },
      schema: consultationNoteResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.note;
}

export async function updateOperatorConsultationNote(
  noteId: string,
  content: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<ConsultationNote> {
  const response = await apiRequest(
    `/operators/me/consultation-notes/${encodeURIComponent(noteId)}`,
    {
      method: "PATCH",
      body: { content },
      schema: consultationNoteResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.note;
}

export async function listOperatorConsultationNotes(
  query: { appointmentId?: string; page?: number; limit?: number },
  accessToken: string,
  options: { signal?: AbortSignal } = {},
) {
  const response = await apiRequest("/operators/me/consultation-notes", {
    schema: consultationNoteListResponseSchema,
    query: { ...query },
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function downloadOperatorConsultationNote(
  noteId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<string> {
  return apiText(
    `/operators/me/consultation-notes/${encodeURIComponent(noteId)}/download`,
    {
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
}
