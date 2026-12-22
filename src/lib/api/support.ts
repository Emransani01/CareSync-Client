import { z } from "zod";

import { apiRequest } from "./client";

/**
 * Self-service support ticket contract
 * (server/src/routes/support.routes.ts, validation/support.schemas.ts).
 * Requires an authenticated patient or operator; the owner comes from the
 * access token, never the request body.
 */

export const SUPPORT_TICKET_STATUSES = [
  "open",
  "in_progress",
  "resolved",
  "closed",
] as const;

export const SUPPORT_TICKET_PRIORITIES = [
  "low",
  "medium",
  "high",
  "urgent",
] as const;

const supportMessageSchema = z.object({
  id: z.string(),
  senderId: z.string(),
  senderRole: z.enum(["patient", "operator", "admin"]),
  content: z.string(),
  createdAt: z.string(),
});

const supportTicketSchema = z.object({
  id: z.string(),
  userId: z.string(),
  subject: z.string(),
  category: z.string().optional(),
  status: z.enum(SUPPORT_TICKET_STATUSES),
  priority: z.enum(SUPPORT_TICKET_PRIORITIES),
  assignedTo: z.string().optional(),
  messages: z.array(supportMessageSchema),
  messageCount: z.number().int(),
  lastMessageAt: z.string().optional(),
  closedAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const supportTicketResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ ticket: supportTicketSchema }),
});

export type SupportTicket = z.infer<typeof supportTicketSchema>;

export interface CreateSupportTicketInput {
  subject: string;
  category?: string;
  message: string;
}

export async function createSupportTicket(
  input: CreateSupportTicketInput,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<SupportTicket> {
  const response = await apiRequest("/support-tickets", {
    method: "POST",
    body: input,
    schema: supportTicketResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.ticket;
}
