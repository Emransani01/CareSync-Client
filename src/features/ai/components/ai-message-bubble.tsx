import {
  BotMessageSquare,
  ShieldAlert,
  UserRound,
} from "lucide-react";

import type { AIMessage } from "@/lib/api/ai";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** One chat turn. Emergency guidance and disclaimers stay visually explicit. */
export function AiMessageBubble({ message }: { message: AIMessage }) {
  if (message.role === "system") {
    return (
      <li className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
        {message.content}
      </li>
    );
  }

  const isUser = message.role === "user";
  return (
    <li className={cn("flex items-start gap-2.5", isUser && "justify-end")}>
      {!isUser ? (
        <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/15">
          <BotMessageSquare aria-hidden="true" className="size-4" />
        </span>
      ) : null}
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
          isUser
            ? "rounded-tr-md bg-emerald-600 text-white"
            : message.emergencyDetected
              ? "rounded-tl-md border border-rose-200 bg-rose-50 text-rose-950"
              : "rounded-tl-md border border-slate-200 bg-white text-slate-700",
        )}
      >
        {message.emergencyDetected ? (
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-rose-700 uppercase">
            <ShieldAlert aria-hidden="true" className="size-4" />
            Emergency guidance
          </p>
        ) : null}
        <p className="whitespace-pre-wrap">{message.content}</p>
        <p
          className={cn(
            "mt-1.5 text-[0.65rem]",
            isUser ? "text-emerald-100/80" : "text-slate-500",
          )}
        >
          {formatDateTime(message.createdAt)}
          {!isUser && message.disclaimerShown
            ? " · medical disclaimer shown"
            : ""}
        </p>
      </div>
      {isUser ? (
        <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 ring-1 ring-slate-200">
          <UserRound aria-hidden="true" className="size-4" />
        </span>
      ) : null}
    </li>
  );
}
