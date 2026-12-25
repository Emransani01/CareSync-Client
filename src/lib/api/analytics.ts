import { z } from "zod";

import { apiRequest } from "./client";
import { APPOINTMENT_STATUSES } from "./appointments";
import { moneyPresentationSchema } from "./money";

/**
 * Analytics contract (server/src/analytics/analyticsDtos.ts). All figures come
 * from MongoDB aggregation over the authenticated operator's real records.
 */
const collectionsSchema = z.object({
  grossPoisha: z.number().int(),
  onlinePaidPoisha: z.number().int(),
  payAtClinicCollectedPoisha: z.number().int(),
  refundsPoisha: z.number().int(),
  netPoisha: z.number().int(),
  gross: moneyPresentationSchema,
  onlinePaid: moneyPresentationSchema,
  payAtClinicCollected: moneyPresentationSchema,
  refunds: moneyPresentationSchema,
  net: moneyPresentationSchema,
});

export const operatorAnalyticsSchema = z.object({
  operatorId: z.string(),
  generatedAt: z.string(),
  timezone: z.literal("Asia/Dhaka"),
  currency: z.literal("BDT"),
  collections: collectionsSchema,
  appointments: z.object({
    byBookingMonth: z.array(
      z.object({
        month: z.string(),
        total: z.number().int(),
        byStatus: z.record(
          z.enum(APPOINTMENT_STATUSES),
          z.number().int(),
        ),
      }),
    ),
    byCompletedMonth: z.array(
      z.object({ month: z.string(), completed: z.number().int() }),
    ),
  }),
  rating: z.object({
    averageRating: z.number().nullable(),
    reviewCount: z.number().int(),
    eligibility: z.string(),
  }),
});

export type OperatorAnalytics = z.infer<typeof operatorAnalyticsSchema>;

const operatorAnalyticsResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ analytics: operatorAnalyticsSchema }),
});

export async function fetchOperatorAnalytics(
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<OperatorAnalytics> {
  const response = await apiRequest("/analytics/operator", {
    schema: operatorAnalyticsResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.analytics;
}

const topDepartmentAnalyticsSchema = z.object({
  departmentId: z.string(),
  name: z.string().nullable(),
  slug: z.string().nullable(),
  totalAppointments: z.number().int(),
  completedAppointments: z.number().int(),
  activeAppointments: z.number().int(),
  cancelledAppointments: z.number().int(),
});

export const adminAnalyticsSchema = z.object({
  generatedAt: z.string(),
  timezone: z.literal("Asia/Dhaka"),
  currency: z.literal("BDT"),
  revenue: collectionsSchema,
  users: z.object({
    total: z.number().int(),
    active: z.number().int(),
    suspended: z.number().int(),
    byRole: z.object({
      admin: z.number().int(),
      operator: z.number().int(),
      patient: z.number().int(),
    }),
  }),
  appointments: z.object({
    active: z.object({
      total: z.number().int(),
      byStatus: z.object({
        pending: z.number().int(),
        confirmed: z.number().int(),
        in_progress: z.number().int(),
      }),
    }),
  }),
  topDepartments: z.array(topDepartmentAnalyticsSchema),
});

export type AdminAnalytics = z.infer<typeof adminAnalyticsSchema>;

const adminAnalyticsResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ analytics: adminAnalyticsSchema }),
});

export async function fetchAdminAnalytics(
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AdminAnalytics> {
  const response = await apiRequest("/admin/analytics", {
    schema: adminAnalyticsResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.analytics;
}
