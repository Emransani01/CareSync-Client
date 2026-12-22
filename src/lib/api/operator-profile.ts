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
  address: z.string(),
  publiclyVisible: z.boolean(),
});

export const operatorOwnProfileSchema = z.object({
  userId: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().optional(),
  avatarUrl: z.string().optional(),
  bio: z.string().optional(),
  qualifications: z.array(z.string()),
  experienceYears: z.number().optional(),
  department: departmentSummarySchema.nullable(),
  clinics: z.array(ownClinicSchema),
  verificationStatus: z.enum(["pending", "verified", "rejected"]),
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
