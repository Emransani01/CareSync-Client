"use client";

import { useState } from "react";
import {
  MessageSquarePlus,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import type { AIConversationSummary } from "@/lib/api/ai";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

interface AiConversationHistoryProps {
  conversations: AIConversationSummary[] | null;
  error: Error | null;
  activeConversationId?: string;
  disabled?: boolean;
  deletingConversationId?: string | null;
  onSelect: (conversationId: string) => void;
  onNewConversation: () => void;
  onDelete: (conversationId: string) => void;
  onRetry: () => void;
}

/**
 * Private conversation history for the signed-in patient. Deletion requires
 * an explicit confirmation and permanently removes the conversation and its
 * messages on the Server.
 */
export function AiConversationHistory({
  conversations,
  error,
  activeConversationId,
  disabled = false,
  deletingConversationId = null,
  onSelect,
  onNewConversation,
  onDelete,
  onRetry,
}: AiConversationHistoryProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const busy = disabled || deletingConversationId !== null;

  return (
    <section
      aria-labelledby="ai-history-heading"
      className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="ai-history-heading"
          className="font-heading text-base font-bold text-slate-900"
        >
          Conversation history
        </h2>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onNewConversation}
          disabled={busy}
        >
          <MessageSquarePlus aria-hidden="true" />
          New
        </Button>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">
        Starting a new chat clears this view; older conversations stay private
        to your account until you delete them.
      </p>

      {error ? (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
        >
          <p>Conversation history could not be loaded.</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-2"
            onClick={onRetry}
          >
            <RefreshCw aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : conversations === null ? (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="mt-3 space-y-2"
        >
          <span className="sr-only">Loading conversations…</span>
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton
              key={index}
              aria-hidden="true"
              className="h-14 w-full rounded-xl"
            />
          ))}
        </div>
      ) : conversations.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            compact
            title="No conversations yet"
            description="Your first message starts one."
            className="rounded-xl px-3 py-5"
          />
        </div>
      ) : (
        <ul className="mt-3 max-h-[26rem] space-y-1 overflow-y-auto pr-1">
          {conversations.map((conversation) => {
            const active = conversation.id === activeConversationId;
            const deleting = deletingConversationId === conversation.id;
            const confirming = confirmingId === conversation.id;
            const title = conversation.title ?? "AI health conversation";
            return (
              <li key={conversation.id}>
                <div
                  className={cn(
                    "rounded-xl transition-colors",
                    active ? "bg-emerald-600" : "hover:bg-emerald-50",
                  )}
                >
                  <div className="flex items-start gap-1">
                    <button
                      type="button"
                      aria-current={active ? "true" : undefined}
                      disabled={busy}
                      onClick={() => onSelect(conversation.id)}
                      className={cn(
                        "min-w-0 flex-1 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none disabled:opacity-60",
                        active ? "text-white" : "text-slate-700",
                      )}
                    >
                      <span className="block truncate text-sm font-semibold">
                        {title}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 block text-[0.68rem]",
                          active ? "text-emerald-100/85" : "text-slate-500",
                        )}
                      >
                        {conversation.messageCount} messages ·{" "}
                        {formatDateTime(
                          conversation.lastMessageAt ?? conversation.updatedAt,
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete conversation ${title}`}
                      title="Delete conversation"
                      disabled={busy}
                      aria-busy={deleting}
                      aria-expanded={confirming}
                      onClick={() =>
                        setConfirmingId((current) =>
                          current === conversation.id ? null : conversation.id,
                        )
                      }
                      className={cn(
                        "mr-1 mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none disabled:opacity-50",
                        active
                          ? "text-emerald-100 hover:bg-emerald-700 hover:text-white"
                          : "text-slate-400 hover:bg-rose-50 hover:text-rose-600",
                      )}
                    >
                      {deleting ? (
                        <Spinner aria-hidden="true" className="size-4" />
                      ) : (
                        <Trash2 aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  </div>
                  {confirming ? (
                    <div className="mx-2 mb-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                      <p>
                        Permanently delete this conversation and all of its
                        messages? This cannot be undone.
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          loading={deleting}
                          disabled={busy && !deleting}
                          onClick={() => {
                            setConfirmingId(null);
                            onDelete(conversation.id);
                          }}
                        >
                          {deleting ? "Deleting…" : "Delete permanently"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => setConfirmingId(null)}
                        >
                          Keep conversation
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 border-t border-slate-100 pt-3 text-[0.7rem] leading-relaxed text-slate-500">
        Conversations are private to your account. Deleting a conversation
        permanently removes its messages and cannot be undone.
      </p>
    </section>
  );
}
