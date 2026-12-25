import { z } from "zod";

import { apiRequest } from "./client";
import { paginationSchema, type ApiPagination } from "./pagination";

export { ApiError } from "./client";
export { getApiBaseUrl } from "./client";

/**
 * CareSync public discovery API client.
 *
 * Contract verified against the server source (read-only inspection):
 *   - GET /api/v1/operators        (server/src/routes/operators.routes.ts)
 *   - GET /api/v1/departments      (server/src/routes/departments.routes.ts)
 *   - GET /api/v1/clinics          (server/src/routes/clinics.routes.ts)
 *   - DTOs: server/src/discovery/discoveryDtos.ts
 *   - Errors: server/src/middleware/errorHandler.ts
 *
 * Transport, base URL, and error handling come from `./client.ts`.
 */

const departmentSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  icon: z.string().optional(),
});

const clinicSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  city: z.string(),
  address: z.string(),
  upazila: z.string().optional(),
  division: z.string().optional(),
  district: z.string().optional(),
});

const operatorSchema = z.object({
  id: z.string(),
  name: z.string(),
  avatarUrl: z.string().optional(),
  bio: z.string().optional(),
  professionalTitle: z.string().optional(),
  qualifications: z.array(z.string()),
  experienceYears: z.number().optional(),
  directoryRecordType: z.enum(["demo", "real"]),
  department: departmentSummarySchema.nullable(),
  specialties: z.array(departmentSummarySchema),
  clinics: z.array(clinicSummarySchema),
  availableFeeRange: z
    .object({
      minPoisha: z.number().int(),
      maxPoisha: z.number().int(),
    })
    .nullable(),
  /** Present only after authoritative BM&DC evidence was reviewed and approved. */
  bmdcEvidenceConfirmed: z.boolean().optional(),
});

const departmentSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().optional(),
  icon: z.string().optional(),
});

const clinicSchema = z.object({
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
  departments: z.array(departmentSummarySchema),
  amenities: z.array(z.string()),
});

const districtSchema = z.object({
  code: z.string(),
  slug: z.string(),
  name: z.string(),
  divisionSlug: z.string(),
});

const divisionSchema = z.object({
  code: z.string(),
  slug: z.string(),
  name: z.string(),
  districts: z.array(districtSchema),
});

const locationsResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ divisions: z.array(divisionSchema) }),
});

function createListResponseSchema<ItemSchema extends z.ZodType>(
  itemSchema: ItemSchema,
) {
  return z.object({
    success: z.literal(true),
    data: z.object({
      items: z.array(itemSchema),
      pagination: paginationSchema,
    }),
  });
}

const operatorListResponseSchema = createListResponseSchema(operatorSchema);
const operatorDetailResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ operator: operatorSchema }),
});
const departmentListResponseSchema = createListResponseSchema(departmentSchema);
const clinicListResponseSchema = createListResponseSchema(clinicSchema);

export type DiscoveryPagination = ApiPagination;
export type OperatorListItem = z.infer<typeof operatorSchema>;
export type DepartmentListItem = z.infer<typeof departmentSchema>;
export type ClinicListItem = z.infer<typeof clinicSchema>;
export type BangladeshDivisionOption = z.infer<typeof divisionSchema>;
export type BangladeshDistrictOption = z.infer<typeof districtSchema>;

export interface DiscoveryListResult<T> {
  items: T[];
  pagination: DiscoveryPagination;
}

export interface DiscoveryListQuery {
  page?: number;
  limit?: number;
  q?: string;
  sort?: string;
  order?: "asc" | "desc";
}

export interface OperatorListQuery extends DiscoveryListQuery {
  departmentId?: string;
  city?: string;
  division?: string;
  district?: string;
  minFee?: number;
  maxFee?: number;
}

export interface ClinicListQuery extends DiscoveryListQuery {
  departmentId?: string;
  city?: string;
  division?: string;
  district?: string;
}

export async function fetchOperators(
  query: OperatorListQuery = {},
  options: { signal?: AbortSignal } = {},
): Promise<DiscoveryListResult<OperatorListItem>> {
  const response = await apiRequest("/operators", {
    schema: operatorListResponseSchema,
    query: { ...query },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function fetchOperator(
  operatorId: string,
  options: { signal?: AbortSignal } = {},
): Promise<OperatorListItem> {
  const response = await apiRequest(
    `/operators/${encodeURIComponent(operatorId)}`,
    {
      schema: operatorDetailResponseSchema,
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.operator;
}

export async function fetchDepartments(
  query: DiscoveryListQuery = {},
  options: { signal?: AbortSignal } = {},
): Promise<DiscoveryListResult<DepartmentListItem>> {
  const response = await apiRequest("/departments", {
    schema: departmentListResponseSchema,
    query: { ...query },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function fetchClinics(
  query: ClinicListQuery = {},
  options: { signal?: AbortSignal } = {},
): Promise<DiscoveryListResult<ClinicListItem>> {
  const response = await apiRequest("/clinics", {
    schema: clinicListResponseSchema,
    query: { ...query },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

/**
 * Fetches the Server's canonical Bangladesh division/district tree. The
 * Client must never keep its own copy of the administrative list.
 */
export async function fetchBangladeshLocations(
  options: { signal?: AbortSignal } = {},
): Promise<BangladeshDivisionOption[]> {
  const response = await apiRequest("/locations", {
    schema: locationsResponseSchema,
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.divisions;
}
