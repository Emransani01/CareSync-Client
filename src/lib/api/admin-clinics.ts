import { z } from "zod";

import { apiRequest } from "./client";
import { paginationSchema, type ApiPagination } from "./pagination";

/**
 * Admin clinic management contract
 * (server/src/routes/adminClinics.routes.ts, server/src/clinics/clinicDtos.ts).
 */

export const adminClinicSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().optional(),
  address: z.string(),
  city: z.string(),
  upazila: z.string().optional(),
  division: z.string().optional(),
  district: z.string().optional(),
  location: z.object({
    type: z.literal("Point"),
    coordinates: z.tuple([z.number(), z.number()]),
  }),
  imageUrl: z.string().optional(),
  departmentIds: z.array(z.string()),
  amenities: z.array(z.string()),
  verificationStatus: z.enum(["pending", "verified", "rejected"]),
  verificationSubmittedAt: z.string().optional(),
  verifiedAt: z.string().optional(),
  verifiedBy: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type AdminClinic = z.infer<typeof adminClinicSchema>;

const clinicListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(adminClinicSchema),
    pagination: paginationSchema,
  }),
});

const clinicResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ clinic: adminClinicSchema }),
});

export interface AdminClinicListQuery {
  q?: string;
  division?: string;
  district?: string;
  city?: string;
  verificationStatus?: "pending" | "verified" | "rejected";
  page?: number;
  limit?: number;
}

export interface AdminClinicCreateInput {
  name: string;
  slug?: string;
  description?: string;
  address: string;
  city: string;
  upazila?: string;
  division?: string;
  district?: string;
  location: { type: "Point"; coordinates: [number, number] };
  imageUrl?: string;
  departmentIds?: string[];
  amenities?: string[];
}

export interface AdminClinicUpdateInput {
  name?: string;
  slug?: string;
  description?: string | null;
  address?: string;
  city?: string;
  upazila?: string | null;
  division?: string | null;
  district?: string | null;
  location?: { type: "Point"; coordinates: [number, number] };
  imageUrl?: string | null;
  departmentIds?: string[];
  amenities?: string[];
}

export interface AdminClinicListResult {
  items: AdminClinic[];
  pagination: ApiPagination;
}

function authHeaders(accessToken: string) {
  return { authorization: `Bearer ${accessToken}` };
}

export async function listClinicsForAdmin(
  query: AdminClinicListQuery,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AdminClinicListResult> {
  const response = await apiRequest("/admin/clinics", {
    schema: clinicListResponseSchema,
    query: { ...query },
    headers: authHeaders(accessToken),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function getClinicForAdmin(
  clinicId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AdminClinic> {
  const response = await apiRequest(
    `/admin/clinics/${encodeURIComponent(clinicId)}`,
    {
      schema: clinicResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.clinic;
}

export async function createClinic(
  input: AdminClinicCreateInput,
  accessToken: string,
): Promise<AdminClinic> {
  const response = await apiRequest("/admin/clinics", {
    method: "POST",
    body: input,
    schema: clinicResponseSchema,
    headers: authHeaders(accessToken),
  });
  return response.data.clinic;
}

export async function updateClinic(
  clinicId: string,
  input: AdminClinicUpdateInput,
  accessToken: string,
): Promise<AdminClinic> {
  const response = await apiRequest(
    `/admin/clinics/${encodeURIComponent(clinicId)}`,
    {
      method: "PATCH",
      body: input,
      schema: clinicResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data.clinic;
}

async function changeClinicVerification(
  clinicId: string,
  action: "verify" | "unverify",
  reason: string,
  accessToken: string,
): Promise<AdminClinic> {
  const response = await apiRequest(
    `/admin/clinics/${encodeURIComponent(clinicId)}/${action}`,
    {
      method: "POST",
      body: reason ? { reason } : {},
      schema: clinicResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data.clinic;
}

export function verifyClinic(
  clinicId: string,
  reason: string,
  accessToken: string,
): Promise<AdminClinic> {
  return changeClinicVerification(clinicId, "verify", reason, accessToken);
}

export function unverifyClinic(
  clinicId: string,
  reason: string,
  accessToken: string,
): Promise<AdminClinic> {
  return changeClinicVerification(clinicId, "unverify", reason, accessToken);
}
