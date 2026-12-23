import { z } from "zod";

import { OBJECT_ID_PATTERN } from "@/lib/auth/schemas";
import { isValidDateKey } from "@/lib/scheduling/dhaka-time";

import { ApiError, apiRequest } from "./client";
import { moneyPresentationSchema } from "./money";
import { paginationSchema, type ApiPagination } from "./pagination";

/**
 * Public slot discovery contract verified against the Server source:
 *   - GET /api/v1/slots       (server/src/routes/slots.routes.ts)
 *   - GET /api/v1/slots/:id
 *   - DTOs: server/src/scheduling/schedulingDtos.ts (PublicSlotDto)
 *   - Query validation: server/src/validation/scheduling.schemas.ts
 *     (publicSlotListQuerySchema)
 *
 * Public slot responses only expose future `available` slots for active,
 * verified operators and verified clinics. Consultation fee, mode, status,
 * and Dhaka presentation fields are always taken from the Server response.
 */

export const CONSULTATION_MODES = ["online", "in_person"] as const;
export type ConsultationMode = (typeof CONSULTATION_MODES)[number];

export const PUBLIC_SLOT_STATUS = "available" as const;

const ISO_INSTANT_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const DHAKA_PRESENTATION_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;

const objectIdSchema = z
  .string()
  .trim()
  .regex(OBJECT_ID_PATTERN, "Must be a valid identifier.");

const isoInstantSchema = z
  .string()
  .trim()
  .regex(
    ISO_INSTANT_PATTERN,
    "Must be an ISO-8601 timestamp with an explicit UTC offset or Z.",
  )
  .refine((value) => !Number.isNaN(new Date(value).getTime()), {
    message: "Must be a valid ISO-8601 timestamp.",
  });

const publicSlotDateSchema = z
  .string()
  .trim()
  .refine(
    isValidDateKey,
    "date must be a valid YYYY-MM-DD calendar date.",
  );

export const publicSlotListQuerySchema = z
  .object({
    operatorId: objectIdSchema.optional(),
    clinicId: objectIdSchema.optional(),
    departmentId: objectIdSchema.optional(),
    mode: z.enum(CONSULTATION_MODES).optional(),
    date: publicSlotDateSchema.optional(),
    from: isoInstantSchema.optional(),
    to: isoInstantSchema.optional(),
    page: z.number().int().min(1, "page must be at least 1.").optional(),
    limit: z
      .number()
      .int()
      .min(1, "limit must be at least 1.")
      .max(50, "limit must not exceed 50.")
      .optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.date && (value.from || value.to)) {
      context.addIssue({
        code: "custom",
        path: ["date"],
        message: "date cannot be combined with from/to.",
      });
    }
    if (value.from === undefined || value.to === undefined) {
      return;
    }
    const fromMs = new Date(value.from).getTime();
    const toMs = new Date(value.to).getTime();
    if (toMs <= fromMs) {
      context.addIssue({
        code: "custom",
        path: ["to"],
        message: "to must be later than from.",
      });
      return;
    }
    const rangeDays = (toMs - fromMs) / (24 * 60 * 60 * 1000);
    if (rangeDays > 62) {
      context.addIssue({
        code: "custom",
        path: ["to"],
        message: "The requested date range must not exceed 62 days.",
      });
    }
  });

export type PublicSlotListQuery = z.infer<typeof publicSlotListQuerySchema>;

export const publicSlotSchema = z.object({
  id: z.string(),
  operatorId: z.string(),
  clinicId: z.string(),
  departmentId: z.string(),
  mode: z.enum(CONSULTATION_MODES),
  status: z.literal(PUBLIC_SLOT_STATUS),
  startsAt: isoInstantSchema,
  endsAt: isoInstantSchema,
  startsAtDhaka: z
    .string()
    .regex(
      DHAKA_PRESENTATION_PATTERN,
      "startsAtDhaka must be an ISO-8601 local date-time with offset.",
    ),
  endsAtDhaka: z
    .string()
    .regex(
      DHAKA_PRESENTATION_PATTERN,
      "endsAtDhaka must be an ISO-8601 local date-time with offset.",
    ),
  dateDhaka: publicSlotDateSchema,
  timezone: z.string().min(1),
  feePoisha: z.number().int().min(0),
  fee: moneyPresentationSchema,
});

export type PublicSlot = z.infer<typeof publicSlotSchema>;

const publicSlotListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(publicSlotSchema),
    pagination: paginationSchema,
  }),
});

const publicSlotResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ slot: publicSlotSchema }),
});

export interface PublicSlotListResult {
  items: PublicSlot[];
  pagination: ApiPagination;
}

export interface PublicSlotApiOptions {
  signal?: AbortSignal;
}

function invalidQueryError(issues: z.ZodError["issues"]): ApiError {
  return new ApiError(
    400,
    "VALIDATION_ERROR",
    "Request validation failed.",
    issues.map((issue) => ({
      path: issue.path.map(String).join(".") || "(root)",
      code: issue.code,
      message: issue.message,
    })),
  );
}

function parsePublicSlotListQuery(
  query: PublicSlotListQuery,
): PublicSlotListQuery {
  const parsed = publicSlotListQuerySchema.safeParse(query);
  if (!parsed.success) {
    throw invalidQueryError(parsed.error.issues);
  }
  return parsed.data;
}

export async function fetchPublicSlots(
  query: PublicSlotListQuery = {},
  options: PublicSlotApiOptions = {},
): Promise<PublicSlotListResult> {
  const validatedQuery = parsePublicSlotListQuery(query);
  const response = await apiRequest("/slots", {
    schema: publicSlotListResponseSchema,
    query: { ...validatedQuery },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function fetchPublicSlot(
  slotId: string,
  options: PublicSlotApiOptions = {},
): Promise<PublicSlot> {
  const parsedId = z.object({ slotId: objectIdSchema }).safeParse({ slotId });
  if (!parsedId.success) {
    throw invalidQueryError(parsedId.error.issues);
  }
  const response = await apiRequest(
    `/slots/${encodeURIComponent(parsedId.data.slotId)}`,
    {
      schema: publicSlotResponseSchema,
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.slot;
}
