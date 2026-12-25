import { z } from "zod";

import { OBJECT_ID_PATTERN } from "@/lib/auth/schemas";

import { ApiError, apiRequest } from "./client";
import { moneyPresentationSchema } from "./money";
import { paginationSchema, type ApiPagination } from "./pagination";

/**
 * Patient appointment contract (server/src/appointments/appointmentDtos.ts).
 * Operator-scoped helpers are added in the operator dashboard modules.
 */
export const APPOINTMENT_STATUSES = [
  "pending",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const CONSULTATION_MODES = ["online", "in_person"] as const;
export type ConsultationMode = (typeof CONSULTATION_MODES)[number];

export const ATTENDANCE_STATUSES = [
  "not_marked",
  "present",
  "absent",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const BOOKING_TYPES = ["online", "pay_at_clinic"] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

/**
 * Payment methods exposed by the Client booking flow. The Server enum still
 * contains legacy `sslcommerz`, but only Stripe is implemented for new online
 * payment sessions and `pay_at_clinic` is the other supported path.
 */
export const BOOKING_PAYMENT_METHODS = ["stripe", "pay_at_clinic"] as const;
export type BookingPaymentMethod = (typeof BOOKING_PAYMENT_METHODS)[number];

const BOOKING_IDEMPOTENCY_KEY_MAX_LENGTH = 128;

const objectIdSchema = z
  .string()
  .trim()
  .regex(OBJECT_ID_PATTERN, "Must be a valid identifier.");

const bookingIdempotencyKeySchema = z
  .string()
  .trim()
  .min(1, "idempotencyKey must not be empty.")
  .max(
    BOOKING_IDEMPOTENCY_KEY_MAX_LENGTH,
    "idempotencyKey is too long.",
  )
  .regex(
    /^[A-Za-z0-9._:-]+$/,
    "idempotencyKey may only contain letters, digits, dot, underscore, colon, and hyphen.",
  );

/**
 * Client request contract for POST /api/v1/appointments. Mirrors the Server's
 * strict `appointmentCreateSchema` while intentionally narrowing paymentMethod
 * to the supported `stripe` and `pay_at_clinic` options.
 */
export const createAppointmentSchema = z
  .object({
    slotId: objectIdSchema,
    paymentMethod: z.enum(BOOKING_PAYMENT_METHODS),
    idempotencyKey: bookingIdempotencyKeySchema.optional(),
  })
  .strict();

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;

export const appointmentSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  operatorId: z.string(),
  clinicId: z.string(),
  departmentId: z.string(),
  slotId: z.string(),
  mode: z.enum(CONSULTATION_MODES),
  status: z.enum(APPOINTMENT_STATUSES),
  attendance: z.enum(ATTENDANCE_STATUSES),
  attendanceMarkedAt: z.string().optional(),
  attendanceMarkedBy: z.string().optional(),
  bookingType: z.enum(BOOKING_TYPES),
  startsAt: z.string(),
  endsAt: z.string(),
  startsAtDhaka: z.string(),
  endsAtDhaka: z.string(),
  dateDhaka: z.string(),
  timezone: z.literal("Asia/Dhaka"),
  consultationFeePoisha: z.number().int(),
  consultationFee: moneyPresentationSchema,
  holdExpiresAt: z.string().optional(),
  holdExpiresAtDhaka: z.string().optional(),
  confirmedAt: z.string().optional(),
  startedAt: z.string().optional(),
  completedAt: z.string().optional(),
  cancelledAt: z.string().optional(),
  cancelledBy: z.string().optional(),
  cancellationReason: z.string().optional(),
  rescheduledFromAppointmentId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type AppointmentDto = z.infer<typeof appointmentSchema>;

const appointmentListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(appointmentSchema),
    pagination: paginationSchema,
  }),
});

const appointmentResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ appointment: appointmentSchema }),
});

export const queueAppointmentSchema = appointmentSchema.extend({
  queuePosition: z.number().int(),
});
export type QueueAppointment = z.infer<typeof queueAppointmentSchema>;

const operatorQueueResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    date: z.string(),
    timezone: z.literal("Asia/Dhaka"),
    items: z.array(queueAppointmentSchema),
    totalItems: z.number().int(),
  }),
});

function invalidCreateAppointmentError(
  issues: z.ZodError["issues"],
): ApiError {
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

/**
 * Creates a patient appointment via POST /api/v1/appointments.
 *
 * The Server accepts the idempotency key in the JSON body (`idempotencyKey`)
 * or in the `Idempotency-Key` header, which takes precedence. The Client sends
 * the header now that the Server CORS allowlist includes it; the body field
 * remains a supported Server fallback for older callers.
 *
 * Both a fresh booking and an idempotent replay return HTTP 201 with
 * `{ success: true, data: { appointment } }`.
 */
export async function createAppointment(
  input: CreateAppointmentInput,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AppointmentDto> {
  const parsed = createAppointmentSchema.safeParse(input);
  if (!parsed.success) {
    throw invalidCreateAppointmentError(parsed.error.issues);
  }
  const { slotId, paymentMethod, idempotencyKey } = parsed.data;
  const response = await apiRequest("/appointments", {
    method: "POST",
    body: {
      slotId,
      paymentMethod,
    },
    schema: appointmentResponseSchema,
    headers: {
      authorization: `Bearer ${accessToken}`,
      ...(idempotencyKey !== undefined
        ? { "Idempotency-Key": idempotencyKey }
        : {}),
    },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.appointment;
}

export interface AppointmentListQuery {
  status?: AppointmentStatus;
  date?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
  sort?: "asc" | "desc";
}

export interface AppointmentListResult {
  items: AppointmentDto[];
  pagination: ApiPagination;
}

export async function listMyAppointments(
  query: AppointmentListQuery,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AppointmentListResult> {
  const response = await apiRequest("/appointments", {
    schema: appointmentListResponseSchema,
    query: { ...query },
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function getMyAppointment(
  appointmentId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AppointmentDto> {
  const response = await apiRequest(
    `/appointments/${encodeURIComponent(appointmentId)}`,
    {
      schema: appointmentResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.appointment;
}

export async function cancelMyAppointment(
  appointmentId: string,
  accessToken: string,
  input: { reason?: string } = {},
  options: { signal?: AbortSignal } = {},
): Promise<AppointmentDto> {
  const response = await apiRequest(
    `/appointments/${encodeURIComponent(appointmentId)}/cancel`,
    {
      method: "POST",
      body: input,
      schema: appointmentResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.appointment;
}

export interface OperatorQueueResult {
  date: string;
  timezone: "Asia/Dhaka";
  items: QueueAppointment[];
  totalItems: number;
}

export async function getOperatorQueue(
  date: string | undefined,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<OperatorQueueResult> {
  const response = await apiRequest("/operators/me/appointments/queue", {
    schema: operatorQueueResponseSchema,
    query: date ? { date } : {},
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function listOperatorAppointments(
  query: AppointmentListQuery & { patientId?: string },
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AppointmentListResult> {
  const response = await apiRequest("/operators/me/appointments", {
    schema: appointmentListResponseSchema,
    query: { ...query },
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function startOperatorAppointment(
  appointmentId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AppointmentDto> {
  const response = await apiRequest(
    `/operators/me/appointments/${encodeURIComponent(appointmentId)}/start`,
    {
      method: "POST",
      schema: appointmentResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.appointment;
}

export async function completeOperatorAppointment(
  appointmentId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AppointmentDto> {
  const response = await apiRequest(
    `/operators/me/appointments/${encodeURIComponent(appointmentId)}/complete`,
    {
      method: "POST",
      schema: appointmentResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.appointment;
}

export async function markOperatorAppointmentAttendance(
  appointmentId: string,
  attendance: "present" | "absent",
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AppointmentDto> {
  const response = await apiRequest(
    `/operators/me/appointments/${encodeURIComponent(appointmentId)}/attendance`,
    {
      method: "PATCH",
      body: { attendance },
      schema: appointmentResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.appointment;
}

export async function cancelOperatorAppointment(
  appointmentId: string,
  accessToken: string,
  input: { reason?: string } = {},
  options: { signal?: AbortSignal } = {},
): Promise<AppointmentDto> {
  const response = await apiRequest(
    `/operators/me/appointments/${encodeURIComponent(appointmentId)}/cancel`,
    {
      method: "POST",
      body: input,
      schema: appointmentResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.appointment;
}

export interface AdminAppointmentListQuery {
  status?: AppointmentStatus;
  patientId?: string;
  operatorId?: string;
  clinicId?: string;
  departmentId?: string;
  date?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
  sort?: "asc" | "desc";
}

/**
 * Admin-only platform-wide appointment oversight via
 * GET /api/v1/admin/appointments. Every read is audit-logged on the Server.
 */
export async function listAdminAppointments(
  query: AdminAppointmentListQuery,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AppointmentListResult> {
  const response = await apiRequest("/admin/appointments", {
    schema: appointmentListResponseSchema,
    query: { ...query },
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function getAdminAppointment(
  appointmentId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AppointmentDto> {
  const response = await apiRequest(
    `/admin/appointments/${encodeURIComponent(appointmentId)}`,
    {
      schema: appointmentResponseSchema,
      headers: { authorization: `Bearer ${accessToken}` },
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.appointment;
}
