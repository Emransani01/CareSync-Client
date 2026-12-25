"use client";

import { useEffect, useRef, useState } from "react";
import {
  BotMessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { siteConfig } from "@/config/site";
import {
  createAIConversation,
  deleteMyAIConversation,
  getMyAIConversation,
  listMyAIConversations,
  sendAIMessage,
  type AIConversation,
  type AIConversationSummary,
} from "@/lib/api/ai";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { AiConversationHistory } from "./ai-conversation-history";
import { AiMessageBubble } from "./ai-message-bubble";

/**
 * Patient AI chat backed by the real Server conversation API. Conversation
 * history is private; "New" starts a fresh chat and patients can permanently
 * delete an owned conversation (with confirmation) from the history panel.
 */
export function AiChat() {
  const authorized = useAuthorizedRequest();
  const [conversations, setConversations] = useState<
    AIConversationSummary[] | null
  >(null);
  const [listError, setListError] = useState<Error | null>(null);
  const [listReloadKey, setListReloadKey] = useState(0);
  const [activeConversation, setActiveConversation] =
    useState<AIConversation | null>(null);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [sending, setSending] = useState(false);
  const [deletingConversationId, setDeletingConversationId] = useState<
    string | null
  >(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const openingRef = useRef(false);
  const sendingRef = useRef(false);
  const deletingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    authorized((token) =>
      listMyAIConversations(
        { page: 1, limit: 20 },
        token,
        { signal: controller.signal },
      ),
    )
      .then((result) => {
        if (active) {
          setConversations(result.items);
          setListError(null);
        }
      })
      .catch((error: unknown) => {
        if (
          !active ||
          (error instanceof DOMException && error.name === "AbortError")
        ) {
          return;
        }
        setConversations([]);
        setListError(
          error instanceof Error
            ? error
            : new Error("Conversation history could not be loaded."),
        );
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [authorized, listReloadKey]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [activeConversation?.messages.length, sending]);

  const openConversation = async (conversationId: string) => {
    if (loadingConversation || openingRef.current || sendingRef.current) {
      return;
    }
    openingRef.current = true;
    setLoadingConversation(true);
    setSendError(null);
    try {
      const conversation = await authorized((token) =>
        getMyAIConversation(conversationId, token),
      );
      setActiveConversation(conversation);
    } catch (error) {
      toast.error("Conversation could not be opened", {
        description: errorMessageFor(error),
      });
    } finally {
      openingRef.current = false;
      setLoadingConversation(false);
    }
  };

  const startNewConversation = () => {
    setActiveConversation(null);
    setInput("");
    setSendError(null);
    inputRef.current?.focus();
  };

  const retryHistory = () => {
    setConversations(null);
    setListError(null);
    setListReloadKey((value) => value + 1);
  };

  const handleDeleteConversation = async (conversationId: string) => {
    if (deletingRef.current || sendingRef.current) {
      return;
    }
    deletingRef.current = true;
    setDeletingConversationId(conversationId);
    try {
      await authorized((token) =>
        deleteMyAIConversation(conversationId, token),
      );
      if (activeConversation?.id === conversationId) {
        setActiveConversation(null);
        setInput("");
        setSendError(null);
      }
      setConversations((current) =>
        current
          ? current.filter((entry) => entry.id !== conversationId)
          : current,
      );
      setListReloadKey((value) => value + 1);
      toast.success("Conversation deleted", {
        description: "Its messages were permanently removed.",
      });
    } catch (error) {
      toast.error("Conversation could not be deleted", {
        description: errorMessageFor(error),
      });
    } finally {
      deletingRef.current = false;
      setDeletingConversationId(null);
    }
  };

  const handleSend = async () => {
    const content = input.trim();
    if (
      content.length === 0 ||
      sendingRef.current ||
      deletingRef.current ||
      openingRef.current
    ) {
      return;
    }
    sendingRef.current = true;
    setSending(true);
    setSendError(null);
    try {
      let conversation = activeConversation;
      if (!conversation) {
        conversation = await authorized((token) =>
          createAIConversation({ title: content.slice(0, 80) }, token),
        );
        setActiveConversation(conversation);
      }
      const updated = await authorized((token) =>
        sendAIMessage(conversation.id, content, token),
      );
      setActiveConversation(updated);
      setInput("");
      setListReloadKey((value) => value + 1);
    } catch (error) {
      const message = errorMessageFor(error);
      setSendError(message);
      toast.error("Message could not be sent", { description: message });
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const messages = activeConversation?.messages ?? [];

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
      <AiConversationHistory
        conversations={conversations}
        error={listError}
        {...(activeConversation
          ? { activeConversationId: activeConversation.id }
          : {})}
        disabled={sending}
        deletingConversationId={deletingConversationId}
        onSelect={(conversationId) => void openConversation(conversationId)}
        onNewConversation={startNewConversation}
        onDelete={(conversationId) =>
          void handleDeleteConversation(conversationId)
        }
        onRetry={retryHistory}
      />

      <section
        aria-labelledby="ai-chat-heading"
        className="flex min-h-[34rem] flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-card"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
              <Sparkles aria-hidden="true" className="size-4" />
            </span>
            <div>
              <h2
                id="ai-chat-heading"
                className="font-heading text-base font-bold text-slate-900"
              >
                CareSync AI
              </h2>
              <p className="text-[0.7rem] text-slate-500">
                General triage guidance, not a diagnosis
              </p>
            </div>
          </div>
          {activeConversation?.model ? (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[0.65rem] font-medium text-slate-500">
              {activeConversation.provider ?? "AI"} · {activeConversation.model}
            </span>
          ) : null}
        </header>

        <div
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto bg-slate-50/40 p-4"
        >
          {loadingConversation ? (
            <LoadingState label="Opening conversation…" />
          ) : messages.length === 0 ? (
            <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-5 text-center shadow-soft sm:p-7">
              <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
                <BotMessageSquare aria-hidden="true" className="size-6" />
              </span>
              <h3 className="mt-4 font-heading text-lg font-bold text-slate-900">
                Describe what you&apos;re experiencing
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                CareSync AI can offer initial triage guidance, suggest a
                department, and point you toward relevant specialists. It never
                replaces a licensed doctor.
              </p>
              <ul className="mt-4 space-y-1.5 text-left text-xs text-slate-500">
                <li>• Symptoms, duration, and what makes them better or worse.</li>
                <li>• Questions you want to ask during your consultation.</li>
                <li>• Which department might be the right starting point.</li>
              </ul>
            </div>
          ) : (
            <ul
              aria-label="Conversation messages"
              aria-live="polite"
              className="space-y-4"
            >
              {messages.map((message) => (
                <AiMessageBubble
                  key={
                    message.id ??
                    `${message.role}-${message.createdAt}-${message.content.length}`
                  }
                  message={message}
                />
              ))}
            </ul>
          )}

          {sending ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 flex items-center gap-2.5 text-sm text-slate-500"
            >
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/15">
                <BotMessageSquare aria-hidden="true" className="size-4" />
              </span>
              <Spinner aria-hidden="true" className="size-4" />
              CareSync AI is thinking…
            </div>
          ) : null}
        </div>

        <div className="border-t border-slate-100 p-4">
          {sendError ? (
            <p
              role="alert"
              className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {sendError}
            </p>
          ) : null}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSend();
            }}
          >
            <label htmlFor="ai-message-input" className="sr-only">
              Message CareSync AI
            </label>
            <Textarea
              ref={inputRef}
              id="ai-message-input"
              value={input}
              maxLength={10_000}
              rows={3}
              placeholder="Describe your symptoms or ask a health question…"
              disabled={sending}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void handleSend();
                }
              }}
              className="min-h-20"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[0.7rem] text-slate-500">
                Enter to send · Shift+Enter for a new line ·{" "}
                {input.length}/10000
              </p>
              <Button
                type="submit"
                size="sm"
                disabled={input.trim().length === 0}
                loading={sending}
              >
                <Send aria-hidden="true" />
                {sending ? "Sending…" : "Send"}
              </Button>
            </div>
          </form>

          <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[0.7rem] leading-relaxed text-amber-900">
            <ShieldAlert
              aria-hidden="true"
              className="mt-0.5 size-3.5 shrink-0"
            />
            <span>
              <span className="font-semibold">Medical safety: </span>
              {siteConfig.aiDisclaimer}
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
