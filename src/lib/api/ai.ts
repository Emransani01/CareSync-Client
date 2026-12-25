import { z } from "zod";

import { apiRequest } from "./client";
import { paginationSchema } from "./pagination";

/**
 * AI conversation contract (server/src/routes/ai.routes.ts, ai/aiDtos.ts).
 * Patient-only; conversations are private to the authenticated user.
 */
export const AI_MESSAGE_ROLES = ["user", "assistant", "system"] as const;
export type AIMessageRole = (typeof AI_MESSAGE_ROLES)[number];

export const aiMessageSchema = z.object({
  id: z.string().optional(),
  role: z.enum(AI_MESSAGE_ROLES),
  content: z.string(),
  safetyFlags: z.array(z.string()),
  disclaimerShown: z.boolean(),
  emergencyDetected: z.boolean(),
  createdAt: z.string(),
});

export type AIMessage = z.infer<typeof aiMessageSchema>;

export const aiConversationSchema = z.object({
  id: z.string(),
  userId: z.string(),
  title: z.string().optional(),
  provider: z.string().optional(),
  model: z.string().optional(),
  messages: z.array(aiMessageSchema),
  messageCount: z.number().int(),
  lastMessageAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type AIConversation = z.infer<typeof aiConversationSchema>;

export const aiConversationSummarySchema = z.object({
  id: z.string(),
  userId: z.string(),
  title: z.string().optional(),
  provider: z.string().optional(),
  model: z.string().optional(),
  messageCount: z.number().int(),
  lastMessageAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type AIConversationSummary = z.infer<
  typeof aiConversationSummarySchema
>;

const aiConversationResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ conversation: aiConversationSchema }),
});

const aiConversationListResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    items: z.array(aiConversationSummarySchema),
    pagination: paginationSchema,
  }),
});

const aiConversationDeleteResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    conversationId: z.string().min(1),
    deleted: z.literal(true),
  }),
});

export interface AIConversationListQuery {
  page?: number;
  limit?: number;
}

function authHeaders(accessToken: string) {
  return { authorization: `Bearer ${accessToken}` };
}

export async function listMyAIConversations(
  query: AIConversationListQuery,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
) {
  const response = await apiRequest("/ai/conversations", {
    schema: aiConversationListResponseSchema,
    query: { ...query },
    headers: authHeaders(accessToken),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data;
}

export async function getMyAIConversation(
  conversationId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AIConversation> {
  const response = await apiRequest(
    `/ai/conversations/${encodeURIComponent(conversationId)}`,
    {
      schema: aiConversationResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.conversation;
}

export async function createAIConversation(
  input: { title?: string },
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AIConversation> {
  const response = await apiRequest("/ai/conversations", {
    method: "POST",
    body: input,
    schema: aiConversationResponseSchema,
    headers: authHeaders(accessToken),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.conversation;
}

export async function sendAIMessage(
  conversationId: string,
  content: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<AIConversation> {
  const response = await apiRequest(
    `/ai/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "POST",
      body: { content },
      schema: aiConversationResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data.conversation;
}

/**
 * Permanently deletes one owned conversation and its embedded messages via
 * DELETE /api/v1/ai/conversations/:conversationId. Missing and non-owned ids
 * both surface the Server's non-enumerating 404.
 */
export async function deleteMyAIConversation(
  conversationId: string,
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<{ conversationId: string; deleted: true }> {
  const response = await apiRequest(
    `/ai/conversations/${encodeURIComponent(conversationId)}`,
    {
      method: "DELETE",
      schema: aiConversationDeleteResponseSchema,
      headers: authHeaders(accessToken),
      ...(options.signal ? { signal: options.signal } : {}),
    },
  );
  return response.data;
}
