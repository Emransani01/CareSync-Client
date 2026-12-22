import { z } from "zod";

import { apiRequest } from "./client";
import { moneyPresentationSchema } from "./money";
import { paginationSchema, type ApiPagination } from "./pagination";

/**
 * Operator scheduling contract (server/src/validation/scheduling.schemas.ts,
 * scheduling/schedulingDtos.ts, routes/operatorScheduling.routes.ts).
 */
export const CONSULTATION_MODES = ["online", "in_person"] as const;
export type ConsultationMode = (typeof CONSULTATION_MODES)[number];

export const SLOT_STATUSES = [
  "available",
  "held",
  "booked",
  "cancelled",
] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];

export const availabilityRuleSchema = z.object({
  id: z.string(),
  operatorId: z.string(),
  clinicId: z.string(),
  departmentId: z.string(),
  dayOfWeek: z.number().int(),
  startMinute: z.number().int(),
  endMinute: z.number().int(),
  startTime: z.string(),
  endTime: z.string(),
  timezone: z.string(),
  slotDurationMinutes: z.number().int(),
  mode: z.enum(CONSULTATION_MODES),
  effectiveFrom: z.string().optional(),
  effectiveTo: z.string().optional(),
  active: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type AvailabilityRule = z.infer<typeof availabilityRuleSchema>;

export const slotSchema = z.object({
  id: z.string(),
  operatorId: z.string(),
  clinicId: z.string(),
  departmentId: z.string(),
  availabilityRuleId: z.string(),
  mode: z.enum(CONSULTATION_MODES),
  status: z.enum(SLOT_STATUSES),
  startsAt: z.string(),
  endsAt: z.string(),
  startsAtDhaka: z.string(),
  endsAtDhaka: z.string(),
  dateDhaka: z.string(),
  timezone: z.string(),
  feePoisha: z.number().int(),
  fee: moneyPresentationSchema,
  heldUntil: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Slot = z.infer<typeof slotSchema>;

const ruleListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ items: z.array(availabilityRuleSchema) }),
});

const ruleResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ rule: availabilityRuleSchema }),
});

const slotListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(slotSchema),
    pagination: paginationSchema,
  }),
});

const slotResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ slot: slotSchema }),
});

export interface AvailabilityRuleCreateInput {
  clinicId: string;
  departmentId?: string;
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  slotDurationMinutes: number;
  timezone?: string;
  mode: ConsultationMode;
  effectiveFrom?: string;
  effectiveTo?: string;
}

export interface AvailabilityRuleUpdateInput {
  clinicId?: string;
  dayOfWeek?: number;
  startMinute?: number;
  endMinute?: number;
  slotDurationMinutes?: number;
  timezone?: string;
  mode?: ConsultationMode;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  active?: boolean;
}

export interface SlotCreateInput {
  availabilityRuleId: string;
  startsAt: string;
  endsAt: string;
  feePoisha: number;
}

export interface SlotUpdateInput {
  startsAt?: string;
  endsAt?: string;
  mode?: ConsultationMode;
  clinicId?: string;
  feePoisha?: number;
  status?: "available" | "cancelled";
}

export interface SlotListQuery {
  status?: SlotStatus;
  availabilityRuleId?: string;
  clinicId?: string;
  mode?: ConsultationMode;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface SlotListResult {
  items: Slot[];
  pagination: ApiPagination;
}

function authHeaders(accessToken: string) {
  return { authorization: `Bearer ${accessToken}` };
}

export async function listMyAvailabilityRules(
  accessToken: string,
  options: { includeInactive?: boolean; signal?: AbortSignal } = {},
): Promise<AvailabilityRule[]> {
  const response = await apiRequest("/operators/me/availability-rules", {
    schema: ruleListResponseSchema,
    query: {
      ...(options.includeInactive ? { includeInactive: "true" } : {}),
    },
    headers: authHeaders(accessToken),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.items;
}

export async function createMyAvailabilityRule(
  input: AvailabilityRuleCreateInput,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AvailabilityRule> {
  const response = await apiRequest("/operators/me/availability-rules", {
    method: "POST",
    body: input,
    schema: ruleResponseSchema,
    headers: authHeaders(accessToken),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.rule;
}

export async function updateMyAvailabilityRule(
  ruleId: string,
  input: AvailabilityRuleUpdateInput,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AvailabilityRule> {
  const response = await apiRequest(
    `/operators/me/availability-rules/${encodeURIComponent(ruleId)}`,
    {
      method: "PATCH",
      body: input,
      schema: ruleResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.rule;
}

export async function deactivateMyAvailabilityRule(
  ruleId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AvailabilityRule> {
  const response = await apiRequest(
    `/operators/me/availability-rules/${encodeURIComponent(ruleId)}`,
    {
      method: "DELETE",
      schema: ruleResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.rule;
}

export async function listMySlots(
  query: SlotListQuery,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<SlotListResult> {
  const response = await apiRequest("/operators/me/slots", {
    schema: slotListResponseSchema,
    query: { ...query },
    headers: authHeaders(accessToken),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function createMySlot(
  input: SlotCreateInput,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<Slot> {
  const response = await apiRequest("/operators/me/slots", {
    method: "POST",
    body: input,
    schema: slotResponseSchema,
    headers: authHeaders(accessToken),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.slot;
}

export async function updateMySlot(
  slotId: string,
  input: SlotUpdateInput,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<Slot> {
  const response = await apiRequest(
    `/operators/me/slots/${encodeURIComponent(slotId)}`,
    {
      method: "PATCH",
      body: input,
      schema: slotResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.slot;
}

export async function deleteMySlot(
  slotId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<Slot> {
  const response = await apiRequest(
    `/operators/me/slots/${encodeURIComponent(slotId)}`,
    {
      method: "DELETE",
      schema: slotResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.slot;
}
