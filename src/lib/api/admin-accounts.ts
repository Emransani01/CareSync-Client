import { z } from "zod";

import { ACCOUNT_STATUSES, USER_ROLES } from "./auth";
import { apiRequest } from "./client";
import { paginationSchema } from "./pagination";

/**
 * Admin account management contract
 * (server/src/routes/adminAccounts.routes.ts, accounts/accountDtos.ts).
 */
export const accountSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(USER_ROLES),
  status: z.enum(ACCOUNT_STATUSES),
  emailVerified: z.boolean(),
  googleLinked: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Account = z.infer<typeof accountSchema>;

const accountListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(accountSchema),
    pagination: paginationSchema,
  }),
});

const accountResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ account: accountSchema }),
});

const revokeSessionsResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    account: accountSchema,
    revokedCount: z.number().int(),
  }),
});

export interface AccountListQuery {
  role?: "admin" | "operator" | "patient";
  status?: "active" | "suspended";
  page?: number;
  limit?: number;
}

function authHeaders(accessToken: string) {
  return { authorization: `Bearer ${accessToken}` };
}

export async function listAccounts(
  query: AccountListQuery,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
) {
  const response = await apiRequest("/admin/accounts", {
    schema: accountListResponseSchema,
    query: { ...query },
    headers: authHeaders(accessToken),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function getAccount(
  userId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<Account> {
  const response = await apiRequest(
    `/admin/accounts/${encodeURIComponent(userId)}`,
    {
      schema: accountResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.account;
}

async function changeStatus(
  userId: string,
  action: "suspend" | "reactivate",
  reason: string,
  accessToken: string,
): Promise<Account> {
  const response = await apiRequest(
    `/admin/accounts/${encodeURIComponent(userId)}/${action}`,
    {
      method: "POST",
      body: reason ? { reason } : {},
      schema: accountResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data.account;
}

export function suspendAccount(
  userId: string,
  reason: string,
  accessToken: string,
) {
  return changeStatus(userId, "suspend", reason, accessToken);
}

export function reactivateAccount(
  userId: string,
  reason: string,
  accessToken: string,
) {
  return changeStatus(userId, "reactivate", reason, accessToken);
}

export async function changeAccountRole(
  userId: string,
  role: "patient" | "operator",
  reason: string,
  accessToken: string,
): Promise<Account> {
  const response = await apiRequest(
    `/admin/accounts/${encodeURIComponent(userId)}/role`,
    {
      method: "PATCH",
      body: { role, ...(reason ? { reason } : {}) },
      schema: accountResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data.account;
}

export async function revokeAccountSessions(
  userId: string,
  reason: string,
  accessToken: string,
): Promise<{ account: Account; revokedCount: number }> {
  const response = await apiRequest(
    `/admin/accounts/${encodeURIComponent(userId)}/revoke-sessions`,
    {
      method: "POST",
      body: reason ? { reason } : {},
      schema: revokeSessionsResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data;
}
