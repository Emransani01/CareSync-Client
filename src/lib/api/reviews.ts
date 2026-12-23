import { z } from "zod";

import { apiRequest } from "./client";
import { paginationSchema, type ApiPagination } from "./pagination";

/**
 * Public featured/top-rated operator endpoints
 * (server/src/routes/reviews.routes.ts, reviewDtos.ts). Only verified operators
 * with approved ratings are returned by the Server.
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
});

const ratingSummarySchema = z.object({
  targetType: z.enum(["operator", "clinic"]),
  targetId: z.string(),
  averageRating: z.number().nullable(),
  reviewCount: z.number().int(),
});

const topRatedOperatorSchema = z.object({
  operatorId: z.string(),
  rating: ratingSummarySchema,
  operator: z.object({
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
      .object({ minPoisha: z.number().int(), maxPoisha: z.number().int() })
      .nullable(),
  }),
});

const topRatedListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(topRatedOperatorSchema),
    pagination: paginationSchema,
  }),
});

const featuredOperatorsResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ items: z.array(topRatedOperatorSchema) }),
});

export type TopRatedOperator = z.infer<typeof topRatedOperatorSchema>;
export type OperatorRatingSummary = z.infer<typeof ratingSummarySchema>;

export interface FeaturedOperatorsQuery {
  departmentId?: string;
  limit?: number;
}

export interface TopRatedOperatorsQuery extends FeaturedOperatorsQuery {
  page?: number;
}

export interface TopRatedOperatorsResult {
  items: TopRatedOperator[];
  pagination: ApiPagination;
}

export async function fetchFeaturedOperators(
  query: FeaturedOperatorsQuery = {},
  options: { signal?: AbortSignal } = {},
): Promise<TopRatedOperator[]> {
  const response = await apiRequest("/reviews/featured-operators", {
    schema: featuredOperatorsResponseSchema,
    query: { ...query },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.items;
}

export async function fetchTopRatedOperators(
  query: TopRatedOperatorsQuery = {},
  options: { signal?: AbortSignal } = {},
): Promise<TopRatedOperatorsResult> {
  const response = await apiRequest("/reviews/top-rated-operators", {
    schema: topRatedListResponseSchema,
    query: { ...query },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}
