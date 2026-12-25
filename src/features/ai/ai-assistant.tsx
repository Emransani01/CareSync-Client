"use client";

import { BotMessageSquare, ShieldAlert } from "lucide-react";

import { useAuth } from "@/components/providers/auth-provider";
import { FullPageLoading } from "@/components/shared/loading-state";
import { ButtonLink } from "@/components/ui/button";
import { dashboardPathForRole, loginPathFor } from "@/lib/auth/roles";
import { AiChat } from "./components/ai-chat";

/**
 * Role-aware AI entry point. The Server restricts AI conversations to patient
 * accounts, so other roles get an honest notice instead of a broken chat.
 */
export function AiAssistant() {
  const { status, user } = useAuth();

  if (status === "loading") {
    return (
      <FullPageLoading
        label="Checking your session…"
        description="Confirming your CareSync account before opening CareSync AI."
        className="py-24"
      />
    );
  }

  if (!user) {
    return (
      <section
        aria-labelledby="ai-signin-heading"
        className="mx-auto max-w-xl rounded-3xl border border-slate-200/80 bg-white p-6 text-center shadow-card sm:p-8"
      >
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
          <BotMessageSquare aria-hidden="true" className="size-6" />
        </span>
        <h2
          id="ai-signin-heading"
          className="mt-4 font-heading text-xl font-bold text-slate-900"
        >
          Sign in to chat with CareSync AI
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          AI conversations are private to your CareSync account. Sign in as a
          patient to keep your history secure.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <ButtonLink href={loginPathFor("/ai-assistant")}>Sign in</ButtonLink>
          <ButtonLink href="/register/patient" variant="outline">
            Create patient account
          </ButtonLink>
        </div>
      </section>
    );
  }

  if (user.role !== "patient") {
    return (
      <section
        aria-labelledby="ai-role-heading"
        className="mx-auto max-w-xl rounded-3xl border border-slate-200/80 bg-white p-6 text-center shadow-card sm:p-8"
      >
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-600/10">
          <ShieldAlert aria-hidden="true" className="size-6" />
        </span>
        <h2
          id="ai-role-heading"
          className="mt-4 font-heading text-xl font-bold text-slate-900"
        >
          CareSync AI is available to patient accounts
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Operators and admins manage care through their dashboards. Patient AI
          conversations are kept separate and private.
        </p>
        <ButtonLink
          href={dashboardPathForRole(user.role)}
          variant="outline"
          className="mt-5"
        >
          Go to your dashboard
        </ButtonLink>
      </section>
    );
  }

  return <AiChat />;
}
