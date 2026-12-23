import { z } from "zod";

import {
  apiRequest,
  apiRequestNoContent,
  getApiBaseUrl,
} from "./client";
import { csrfHeaders } from "./csrf";

/**
 * Auth API contract verified against the server source:
 *   - server/src/routes/auth.routes.ts
 *   - server/src/validation/auth.schemas.ts
 *   - server/src/auth/authService.ts (PublicUser)
 *
 * Register/login/refresh return an access token in JSON plus the HttpOnly
 * refresh cookie and readable CSRF cookie. Refresh/logout additionally require
 * the X-CSRF-Token header and a trusted Origin.
 */

export const USER_ROLES = ["admin", "operator", "patient"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ACCOUNT_STATUSES = ["active", "suspended"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const publicUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(USER_ROLES),
  status: z.enum(ACCOUNT_STATUSES),
  emailVerified: z.boolean(),
  emailVerifiedAt: z.string().optional(),
  avatarUrl: z.string().optional(),
  phone: z.string().optional(),
  bio: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type PublicUser = z.infer<typeof publicUserSchema>;

export const authSessionResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    user: publicUserSchema,
    accessToken: z.string().min(1),
    tokenType: z.literal("Bearer"),
    expiresIn: z.number().int().positive(),
  }),
});

export type AuthSessionResponse = z.infer<typeof authSessionResponseSchema>;

export const currentUserResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ user: publicUserSchema }),
});

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface PatientRegistrationInput {
  name: string;
  email: string;
  password: string;
  avatarUrl?: string;
}

export interface OperatorRegistrationInput extends PatientRegistrationInput {
  licenseNumber: string;
  departmentId: string;
  clinicIds?: string[];
  qualifications?: string[];
  experienceYears?: number;
  bio?: string;
}

export async function login(
  input: LoginInput,
  options: RequestOptions = {},
): Promise<AuthSessionResponse> {
  return apiRequest("/auth/login", {
    method: "POST",
    body: input,
    schema: authSessionResponseSchema,
    credentials: "include",
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

export async function registerPatient(
  input: PatientRegistrationInput,
  options: RequestOptions = {},
): Promise<AuthSessionResponse> {
  return apiRequest("/auth/register/patient", {
    method: "POST",
    body: input,
    schema: authSessionResponseSchema,
    credentials: "include",
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

export async function registerOperator(
  input: OperatorRegistrationInput,
  options: RequestOptions = {},
): Promise<AuthSessionResponse> {
  return apiRequest("/auth/register/operator", {
    method: "POST",
    body: {
      ...input,
      clinicIds: input.clinicIds ?? [],
    },
    schema: authSessionResponseSchema,
    credentials: "include",
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

/**
 * Rotates the refresh session. Requires the refresh cookie plus the CSRF
 * header; the browser supplies the trusted Origin automatically.
 */
export async function refreshSession(
  options: RequestOptions = {},
): Promise<AuthSessionResponse> {
  return apiRequest("/auth/refresh", {
    method: "POST",
    schema: authSessionResponseSchema,
    credentials: "include",
    headers: csrfHeaders(),
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

/** Revokes the presented refresh session and clears the auth cookies. */
export async function logoutSession(
  options: RequestOptions = {},
): Promise<void> {
  await apiRequestNoContent("/auth/logout", {
    method: "POST",
    credentials: "include",
    headers: csrfHeaders(),
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

export async function fetchCurrentUser(
  accessToken: string,
  options: RequestOptions = {},
): Promise<PublicUser> {
  const response = await apiRequest("/auth/me", {
    schema: currentUserResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.user;
}

export interface ProfileUpdateInput {
  name?: string;
  phone?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
}

/** Updates the authenticated user's own allowlisted profile fields. */
export async function updateProfile(
  input: ProfileUpdateInput,
  accessToken: string,
  options: RequestOptions = {},
): Promise<PublicUser> {
  const response = await apiRequest("/auth/me", {
    method: "PATCH",
    body: input,
    schema: currentUserResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.user;
}

/** Server-side Google OAuth start URL; it redirects to Google's consent page. */
export function googleAuthorizationUrl(): string {
  return `${getApiBaseUrl()}/auth/google/start`;
}
