import { z } from "zod";

import { apiBlob, apiRequest } from "./client";
import {
  BMDC_CONFIRMATION_STATUSES,
  operatorOwnProfileSchema,
  type BmdcConfirmationStatus,
  type BmdcEvidenceSource,
  type BmdcEvidenceType,
} from "./operator-profile";
import { paginationSchema } from "./pagination";

/**
 * Admin operator management contract
 * (server/src/routes/adminOperators.routes.ts,
 * routes/verificationDocuments.routes.ts, operators/operatorDtos.ts).
 */

export const VERIFICATION_STATUSES = [
  "pending",
  "verified",
  "rejected",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export type { BmdcConfirmationStatus };

const operatorAdminListItemSchema = z.object({
  userId: z.string(),
  name: z.string(),
  email: z.string(),
  verificationStatus: z.enum(VERIFICATION_STATUSES),
  bmdcConfirmationStatus: z.enum(BMDC_CONFIRMATION_STATUSES),
  directoryRecordType: z.enum(["demo", "real"]),
  directoryReviewStatus: z.enum(["not_required", "pending", "approved", "rejected"]),
  accountStatus: z.enum(["active", "suspended"]),
  clinicCount: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type OperatorAdminListItem = z.infer<
  typeof operatorAdminListItemSchema
>;

export const operatorAdminProfileSchema = operatorOwnProfileSchema.extend({
  licenseNumber: z.string(),
  verifiedAt: z.string().optional(),
  verifiedBy: z.string().optional(),
});

export type OperatorAdminProfile = z.infer<
  typeof operatorAdminProfileSchema
>;

const auditHistoryItemSchema = z.object({
  id: z.string(),
  action: z.string(),
  actorId: z.string().optional(),
  actorRole: z.string().optional(),
  summary: z.string(),
  createdAt: z.string(),
});

export type OperatorAuditHistoryItem = z.infer<
  typeof auditHistoryItemSchema
>;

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

export const BMDC_AUTHORITATIVE_DOCUMENT_TYPES = [
  "bmdc_registration_certificate",
  "bmdc_verification_letter",
  "bmdc_official_portal_record",
] as const satisfies readonly VerificationDocumentType[];

export const BMDC_AUTHORITATIVE_EVIDENCE_SOURCES = [
  "bmdc_official_document",
  "bmdc_official_portal",
] as const satisfies readonly BmdcEvidenceSource[];

export const BMDC_AUTHORITATIVE_EVIDENCE_TYPES = [
  "registration_certificate",
  "verification_letter",
  "official_portal_record",
] as const satisfies readonly BmdcEvidenceType[];

export const verificationDocumentSchema = z.object({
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

export type VerificationDocument = z.infer<
  typeof verificationDocumentSchema
>;

const operatorListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(operatorAdminListItemSchema),
    pagination: paginationSchema,
  }),
});

const operatorResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ operator: operatorAdminProfileSchema }),
});

const auditHistoryResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ history: z.array(auditHistoryItemSchema) }),
});

const verificationDocumentListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(verificationDocumentSchema),
    pagination: paginationSchema,
  }),
});

const verificationDocumentResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ document: verificationDocumentSchema }),
});

export interface OperatorAdminListQuery {
  verificationStatus?: VerificationStatus;
  bmdcConfirmationStatus?: BmdcConfirmationStatus;
  accountStatus?: "active" | "suspended";
  page?: number;
  limit?: number;
}

export interface VerificationDecisionInput {
  decision: "verified" | "rejected";
  reason?: string;
  verificationDocumentIds?: string[];
}

export interface DirectoryReviewDecisionInput {
  decision: "approved" | "rejected";
  reason: string;
  duplicateCheckCompleted?: boolean;
}

export interface ProfileProvenanceDecisionInput {
  decision: "accepted" | "rejected" | "conflict" | "stale";
  reason?: string;
}

export interface BmdcDecisionInput {
  decision: "internally_reviewed" | "officially_confirmed" | "rejected";
  evidenceSource: BmdcEvidenceSource;
  evidenceType: BmdcEvidenceType;
  verificationDocumentIds: string[];
  reason?: string;
  authoritativeEvidenceReviewed?: boolean;
}

function authHeaders(accessToken: string) {
  return { authorization: `Bearer ${accessToken}` };
}

export async function listOperatorsForAdmin(
  query: OperatorAdminListQuery,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
) {
  const response = await apiRequest("/admin/operators", {
    schema: operatorListResponseSchema,
    query: { ...query },
    headers: authHeaders(accessToken),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function getOperatorForAdmin(
  operatorId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<OperatorAdminProfile> {
  const response = await apiRequest(
    `/admin/operators/${encodeURIComponent(operatorId)}`,
    {
      schema: operatorResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.operator;
}

export async function decideOperatorVerification(
  operatorId: string,
  input: VerificationDecisionInput,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<OperatorAdminProfile> {
  const response = await apiRequest(
    `/admin/operators/${encodeURIComponent(operatorId)}/verification`,
    {
      method: "PATCH",
      body: {
        ...input,
        verificationDocumentIds: input.verificationDocumentIds ?? [],
      },
      schema: operatorResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.operator;
}

export async function decideOperatorProfileProvenance(
  operatorId: string,
  sourceId: string,
  input: ProfileProvenanceDecisionInput,
  accessToken: string,
): Promise<OperatorAdminProfile> {
  const response = await apiRequest(
    `/admin/operators/${encodeURIComponent(operatorId)}/provenance/${encodeURIComponent(sourceId)}`,
    {
      method: "PATCH",
      body: input,
      schema: operatorResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data.operator;
}

export async function decideOperatorDirectoryReview(
  operatorId: string,
  input: DirectoryReviewDecisionInput,
  accessToken: string,
): Promise<OperatorAdminProfile> {
  const response = await apiRequest(
    `/admin/operators/${encodeURIComponent(operatorId)}/directory-review`,
    {
      method: "PATCH",
      body: { duplicateCheckCompleted: false, ...input },
      schema: operatorResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data.operator;
}

/**
 * Admin BM&DC evidence decision. `officially_confirmed` records CareSync's
 * review of authoritative BM&DC evidence, never an official BM&DC statement.
 */
export async function decideBmdcConfirmation(
  operatorId: string,
  input: BmdcDecisionInput,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<OperatorAdminProfile> {
  const response = await apiRequest(
    `/admin/operators/${encodeURIComponent(operatorId)}/bmdc/confirmation`,
    {
      method: "PATCH",
      body: input,
      schema: operatorResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.operator;
}

async function changeOperatorAccount(
  operatorId: string,
  action: "suspend" | "reactivate",
  reason: string,
  accessToken: string,
): Promise<OperatorAdminProfile> {
  const response = await apiRequest(
    `/admin/operators/${encodeURIComponent(operatorId)}/${action}`,
    {
      method: "POST",
      body: reason ? { reason } : {},
      schema: operatorResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data.operator;
}

export function suspendOperator(
  operatorId: string,
  reason: string,
  accessToken: string,
) {
  return changeOperatorAccount(
    operatorId,
    "suspend",
    reason,
    accessToken,
  );
}

export function reactivateOperator(
  operatorId: string,
  reason: string,
  accessToken: string,
) {
  return changeOperatorAccount(
    operatorId,
    "reactivate",
    reason,
    accessToken,
  );
}

export async function listOperatorAuditHistory(
  operatorId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<OperatorAuditHistoryItem[]> {
  const response = await apiRequest(
    `/admin/operators/${encodeURIComponent(operatorId)}/audit-history`,
    {
      schema: auditHistoryResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.history;
}

export async function listOperatorVerificationDocuments(
  operatorId: string,
  accessToken: string,
  query: { page?: number; limit?: number } = {},
  options: { signal?: AbortSignal } = {},
) {
  const response = await apiRequest(
    `/admin/operators/${encodeURIComponent(operatorId)}/verification-documents`,
    {
      schema: verificationDocumentListResponseSchema,
      query: { ...query },
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data;
}

export async function inspectVerificationDocument(
  documentId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<VerificationDocument> {
  const response = await apiRequest(
    `/admin/verification-documents/${encodeURIComponent(documentId)}`,
    {
      schema: verificationDocumentResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.document;
}

export async function downloadVerificationDocument(
  documentId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<Blob> {
  return apiBlob(
    `/admin/verification-documents/${encodeURIComponent(documentId)}/download`,
    {
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
}
