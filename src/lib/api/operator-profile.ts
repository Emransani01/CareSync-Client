import { z } from "zod";

import { apiRequest } from "./client";

/**
 * Operator self profile contract (server/src/operators/operatorDtos.ts).
 * Used by the dashboard to scope clinics and departments to the session user.
 */
const departmentSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  icon: z.string().optional(),
});

const ownClinicSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  city: z.string(),
  upazila: z.string().optional(),
  division: z.string().optional(),
  district: z.string().optional(),
  address: z.string(),
  publiclyVisible: z.boolean(),
});

export const BMDC_CONFIRMATION_STATUSES = [
  "not_submitted",
  "pending",
  "internally_reviewed",
  "officially_confirmed",
  "rejected",
] as const;
export type BmdcConfirmationStatus =
  (typeof BMDC_CONFIRMATION_STATUSES)[number];

export const BMDC_EVIDENCE_SOURCES = [
  "operator_upload",
  "bmdc_official_document",
  "bmdc_official_portal",
] as const;
export type BmdcEvidenceSource = (typeof BMDC_EVIDENCE_SOURCES)[number];

export const BMDC_EVIDENCE_TYPES = [
  "registration_certificate",
  "verification_letter",
  "official_portal_record",
  "other",
] as const;
export type BmdcEvidenceType = (typeof BMDC_EVIDENCE_TYPES)[number];

export const bmdcRegistrationSchema = z.object({
  normalizedNumber: z.string().optional(),
  submittedOriginalNumber: z.string().optional(),
  confirmationStatus: z.enum(BMDC_CONFIRMATION_STATUSES),
  evidenceSource: z.enum(BMDC_EVIDENCE_SOURCES).optional(),
  evidenceType: z.enum(BMDC_EVIDENCE_TYPES).optional(),
  reviewedDocumentCount: z.number().int().optional(),
  confirmedAt: z.string().optional(),
  confirmedBy: z.string().optional(),
  rejectionReason: z.string().optional(),
  reviewHistory: z.array(
    z.object({
      decision: z.enum([
        "internally_reviewed",
        "officially_confirmed",
        "rejected",
      ]),
      evidenceSource: z.enum(BMDC_EVIDENCE_SOURCES),
      evidenceType: z.enum(BMDC_EVIDENCE_TYPES),
      documentCount: z.number().int(),
      decidedAt: z.string(),
      decidedBy: z.string().optional(),
      reason: z.string().optional(),
    }),
  ),
});

export type BmdcRegistration = z.infer<typeof bmdcRegistrationSchema>;

export const PROFILE_PROVENANCE_FIELDS = [
  "name",
  "professionalTitle",
  "bio",
  "qualifications",
  "experienceYears",
  "departmentId",
  "specialtyDepartmentIds",
  "clinicAffiliations",
] as const;
export type ProfileProvenanceField =
  (typeof PROFILE_PROVENANCE_FIELDS)[number];

export const PROFILE_PROVENANCE_SOURCE_TYPES = [
  "bmdc_public_resource",
  "government_facility_registry",
  "hospital_website",
  "medical_college_website",
  "clinic_website",
  "doctor_submitted",
  "other_institutional",
] as const;
export type ProfileProvenanceSourceType =
  (typeof PROFILE_PROVENANCE_SOURCE_TYPES)[number];

const profileProvenanceSchema = z.object({
  id: z.string(),
  field: z.enum(PROFILE_PROVENANCE_FIELDS),
  claimKey: z.string(),
  sourceType: z.enum(PROFILE_PROVENANCE_SOURCE_TYPES),
  sourceUrl: z.string(),
  checkedAt: z.string(),
  pageLocator: z.string(),
  reviewStatus: z.enum(["pending", "accepted", "rejected", "conflict", "stale"]),
  reviewedAt: z.string().optional(),
  reviewedBy: z.string().optional(),
  reviewReason: z.string().optional(),
  isStale: z.boolean(),
  reviewHistory: z.array(
    z.object({
      decision: z.enum(["accepted", "rejected", "conflict", "stale"]),
      decidedAt: z.string(),
      decidedBy: z.string(),
      reason: z.string().optional(),
    }),
  ),
});

export type OperatorProfileProvenance = z.infer<typeof profileProvenanceSchema>;

export const operatorOwnProfileSchema = z.object({
  userId: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().optional(),
  avatarUrl: z.string().optional(),
  bio: z.string().optional(),
  professionalTitle: z.string().optional(),
  qualifications: z.array(z.string()),
  experienceYears: z.number().optional(),
  department: departmentSummarySchema.nullable(),
  specialties: z.array(departmentSummarySchema),
  directoryRecordType: z.enum(["demo", "real"]),
  directoryReviewStatus: z.enum(["not_required", "pending", "approved", "rejected"]),
  directoryReviewedAt: z.string().optional(),
  directoryReviewedBy: z.string().optional(),
  directoryApprovalExpiresAt: z.string().optional(),
  directoryReviewReason: z.string().optional(),
  directoryReviewHistory: z.array(z.object({
    decision: z.enum(["approved", "rejected"]),
    decidedAt: z.string(),
    decidedBy: z.string(),
    reason: z.string(),
  })),
  directoryReadiness: z.object({
    ready: z.boolean(),
    missingClaims: z.array(z.string()),
    staleClaims: z.array(z.string()),
    conflictingClaims: z.array(z.string()),
    potentialDuplicates: z.array(z.object({ userId: z.string(), name: z.string() })).optional(),
  }).optional(),
  profileProvenance: z.array(profileProvenanceSchema),
  clinics: z.array(ownClinicSchema),
  verificationStatus: z.enum(["pending", "verified", "rejected"]),
  verificationSubmittedAt: z.string().optional(),
  verificationRejectionReason: z.string().optional(),
  bmdcRegistration: bmdcRegistrationSchema.optional(),
  accountStatus: z.enum(["active", "suspended"]),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type OperatorOwnProfile = z.infer<typeof operatorOwnProfileSchema>;

const operatorProfileResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ profile: operatorOwnProfileSchema }),
});

export async function fetchMyOperatorProfile(
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<OperatorOwnProfile> {
  const response = await apiRequest("/operators/me", {
    schema: operatorProfileResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.profile;
}

export interface OperatorProfileUpdateInput {
  bio?: string | null;
  professionalTitle?: string | null;
  qualifications?: string[];
  experienceYears?: number | null;
  departmentId?: string;
  specialtyDepartmentIds?: string[];
}

export interface AddProfileProvenanceInput {
  field: ProfileProvenanceField;
  claimKey: string;
  sourceType: ProfileProvenanceSourceType;
  sourceUrl: string;
  checkedAt: string;
  pageLocator: string;
}

/**
 * Updates allowlisted professional/application fields. Verification, license,
 * and account status are admin-controlled and rejected by the Server.
 */
export async function updateMyOperatorProfile(
  input: OperatorProfileUpdateInput,
  accessToken: string,
): Promise<OperatorOwnProfile> {
  const response = await apiRequest("/operators/me", {
    method: "PATCH",
    body: input,
    schema: operatorProfileResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
  });
  return response.data.profile;
}

/**
 * Returns a rejected application to pending. The Server clears the previous
 * rejection and verification outcome; Admin review remains the only path to
 * verification.
 */
export async function submitProfileProvenance(
  input: AddProfileProvenanceInput,
  accessToken: string,
): Promise<OperatorOwnProfile> {
  const response = await apiRequest("/operators/me/provenance", {
    method: "POST",
    body: input,
    schema: operatorProfileResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
  });
  return response.data.profile;
}

export async function resubmitOperatorVerification(
  accessToken: string,
): Promise<OperatorOwnProfile> {
  const response = await apiRequest("/operators/me/verification/resubmit", {
    method: "POST",
    body: {},
    schema: operatorProfileResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
  });
  return response.data.profile;
}

/**
 * Doctor self-scoped BM&DC registration submission or correction. A submitted
 * number is never treated as official confirmation; Admin evidence review is
 * still required.
 */
export async function submitBmdcRegistration(
  registrationNumber: string,
  accessToken: string,
): Promise<OperatorOwnProfile> {
  const response = await apiRequest("/operators/me/bmdc/registration", {
    method: "PUT",
    body: { registrationNumber },
    schema: operatorProfileResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
  });
  return response.data.profile;
}

/**
 * Associates the authenticated operator with an existing clinic. The Server
 * scopes this to the session user; no operator id is accepted from the Client.
 */
export async function addMyClinicAssociation(
  clinicId: string,
  accessToken: string,
): Promise<OperatorOwnProfile> {
  const response = await apiRequest(
    `/operators/me/clinics/${encodeURIComponent(clinicId)}`,
    {
      method: "PUT",
      schema: operatorProfileResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
    },
  );
  return response.data.profile;
}

/** Removes one of the authenticated operator's own clinic associations. */
export async function removeMyClinicAssociation(
  clinicId: string,
  accessToken: string,
): Promise<OperatorOwnProfile> {
  const response = await apiRequest(
    `/operators/me/clinics/${encodeURIComponent(clinicId)}`,
    {
      method: "DELETE",
      schema: operatorProfileResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
    },
  );
  return response.data.profile;
}
