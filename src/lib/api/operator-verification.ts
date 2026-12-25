import { z } from "zod";

import { apiRequest } from "./client";
import { paginationSchema } from "./pagination";

/**
 * Operator-owned private verification documents
 * (server/src/routes/verificationDocuments.routes.ts, operator router).
 * Ownership always comes from the access token, never from the request body.
 */

export const VERIFICATION_DOCUMENT_TYPES = [
  "medical_license",
  "degree_certificate",
  "government_id",
  "clinic_affiliation_proof",
  "other",
  "bmdc_registration_certificate",
  "bmdc_verification_letter",
  "bmdc_official_portal_record",
] as const;
export type VerificationDocumentType =
  (typeof VERIFICATION_DOCUMENT_TYPES)[number];

export const ALLOWED_VERIFICATION_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export type VerificationDocumentMimeType =
  (typeof ALLOWED_VERIFICATION_DOCUMENT_MIME_TYPES)[number];

export const VERIFICATION_DOCUMENT_MAX_BYTES = 2 * 1024 * 1024;

export const operatorVerificationDocumentSchema = z.object({
  id: z.string(),
  operatorId: z.string(),
  documentType: z.enum(VERIFICATION_DOCUMENT_TYPES),
  title: z.string(),
  description: z.string().optional(),
  mimeType: z.string(),
  sizeBytes: z.number().int(),
  checksumSha256: z.string().optional(),
  fileName: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type OperatorVerificationDocument = z.infer<
  typeof operatorVerificationDocumentSchema
>;

const documentListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(operatorVerificationDocumentSchema),
    pagination: paginationSchema,
  }),
});

const documentResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ document: operatorVerificationDocumentSchema }),
});

export interface OperatorVerificationDocumentList {
  items: OperatorVerificationDocument[];
  pagination: z.infer<typeof paginationSchema>;
}

export interface OperatorVerificationDocumentUpload {
  documentType: VerificationDocumentType;
  title: string;
  description?: string;
  fileName: string;
  mimeType: VerificationDocumentMimeType;
  contentBase64: string;
}

function authHeaders(accessToken: string) {
  return { authorization: `Bearer ${accessToken}` };
}

export async function listMyVerificationDocuments(
  accessToken: string,
  query: { page?: number; limit?: number } = {},
  options: { signal?: AbortSignal } = {},
): Promise<OperatorVerificationDocumentList> {
  const response = await apiRequest(
    "/operators/me/verification-documents",
    {
      schema: documentListResponseSchema,
      query: { ...query },
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data;
}

export async function uploadMyVerificationDocument(
  input: OperatorVerificationDocumentUpload,
  accessToken: string,
): Promise<OperatorVerificationDocument> {
  const response = await apiRequest(
    "/operators/me/verification-documents",
    {
      method: "POST",
      body: input,
      schema: documentResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data.document;
}

export async function deleteMyVerificationDocument(
  documentId: string,
  accessToken: string,
): Promise<OperatorVerificationDocument> {
  const response = await apiRequest(
    `/operators/me/verification-documents/${encodeURIComponent(documentId)}`,
    {
      method: "DELETE",
      schema: documentResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data.document;
}
