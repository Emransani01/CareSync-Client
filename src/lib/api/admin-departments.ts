import { z } from "zod";

import { apiRequest } from "./client";
import { paginationSchema, type ApiPagination } from "./pagination";

/**
 * Admin department management contract
 * (server/src/routes/adminDepartments.routes.ts,
 * server/src/departments/departmentDtos.ts).
 */

export const departmentAdminSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().optional(),
  icon: z.string().optional(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type DepartmentAdmin = z.infer<typeof departmentAdminSchema>;

const departmentListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(departmentAdminSchema),
    pagination: paginationSchema,
  }),
});

const departmentResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ department: departmentAdminSchema }),
});

export interface DepartmentAdminListQuery {
  q?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface DepartmentCreateInput {
  name: string;
  slug?: string;
  description?: string;
  icon?: string;
}

export interface DepartmentUpdateInput {
  name?: string;
  slug?: string;
  description?: string | null;
  icon?: string | null;
}

export interface DepartmentAdminListResult {
  items: DepartmentAdmin[];
  pagination: ApiPagination;
}

function authHeaders(accessToken: string) {
  return { authorization: `Bearer ${accessToken}` };
}

export async function listDepartmentsForAdmin(
  query: DepartmentAdminListQuery,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<DepartmentAdminListResult> {
  const response = await apiRequest("/admin/departments", {
    schema: departmentListResponseSchema,
    query: { ...query },
    headers: authHeaders(accessToken),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function getDepartmentForAdmin(
  departmentId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<DepartmentAdmin> {
  const response = await apiRequest(
    `/admin/departments/${encodeURIComponent(departmentId)}`,
    {
      schema: departmentResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.department;
}

export async function createDepartment(
  input: DepartmentCreateInput,
  accessToken: string,
): Promise<DepartmentAdmin> {
  const response = await apiRequest("/admin/departments", {
    method: "POST",
    body: input,
    schema: departmentResponseSchema,
    headers: authHeaders(accessToken),
  });
  return response.data.department;
}

export async function updateDepartment(
  departmentId: string,
  input: DepartmentUpdateInput,
  accessToken: string,
): Promise<DepartmentAdmin> {
  const response = await apiRequest(
    `/admin/departments/${encodeURIComponent(departmentId)}`,
    {
      method: "PATCH",
      body: input,
      schema: departmentResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data.department;
}

async function changeDepartmentStatus(
  departmentId: string,
  action: "activate" | "deactivate",
  reason: string,
  accessToken: string,
): Promise<DepartmentAdmin> {
  const response = await apiRequest(
    `/admin/departments/${encodeURIComponent(departmentId)}/${action}`,
    {
      method: "POST",
      body: reason ? { reason } : {},
      schema: departmentResponseSchema,
      headers: authHeaders(accessToken),
    },
  );
  return response.data.department;
}

export function activateDepartment(
  departmentId: string,
  reason: string,
  accessToken: string,
): Promise<DepartmentAdmin> {
  return changeDepartmentStatus(
    departmentId,
    "activate",
    reason,
    accessToken,
  );
}

export function deactivateDepartment(
  departmentId: string,
  reason: string,
  accessToken: string,
): Promise<DepartmentAdmin> {
  return changeDepartmentStatus(
    departmentId,
    "deactivate",
    reason,
    accessToken,
  );
}
