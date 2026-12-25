"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Send } from "lucide-react";
import { toast } from "sonner";

import { FormField } from "@/components/auth/form-field";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api/client";
import { createSupportTicket, type SupportTicket } from "@/lib/api/support";
import {
  apiFieldErrors,
  errorMessageFor,
  zodFieldErrors,
  type FieldErrors,
} from "@/lib/auth/form-errors";
import { loginPathFor } from "@/lib/auth/roles";
import { contactFormSchema } from "@/lib/contact/schemas";

/**
 * Contact/support form backed by the real support-ticket API. Tickets require
 * an authenticated account (Server contract); anonymous visitors are routed to
 * sign in instead of receiving a fake success.
 */
export function ContactForm() {
  const { user, accessToken, isAuthenticated, status } = useAuth();
  const router = useRouter();
  const submittingRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitted, setSubmitted] = useState<SupportTicket | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }
    setFormError(null);
    setFieldErrors({});
    const formData = new FormData(event.currentTarget);
    const parsed = contactFormSchema.safeParse({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      subject: String(formData.get("subject") ?? ""),
      message: String(formData.get("message") ?? ""),
    });
    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error));
      return;
    }

    if (!isAuthenticated || !accessToken) {
      toast.info("Sign in to submit a support ticket", {
        description:
          "Tickets are linked to your CareSync account so support can reply securely.",
      });
      router.push(loginPathFor("/contact"));
      return;
    }

    submittingRef.current = true;
    setPending(true);
    try {
      const ticket = await createSupportTicket(
        { subject: parsed.data.subject, message: parsed.data.message },
        accessToken,
      );
      setSubmitted(ticket);
      toast.success("Support ticket submitted", {
        description: `Reference ${ticket.id}`,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(apiFieldErrors(error));
      }
      const message = errorMessageFor(error);
      setFormError(message);
      toast.error("Support ticket could not be submitted", {
        description: message,
      });
    } finally {
      submittingRef.current = false;
      setPending(false);
    }
  };

  if (submitted) {
    return (
      <div
        role="status"
        className="rounded-[2rem] border border-emerald-200 bg-emerald-50/70 p-6 sm:p-8"
      >
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-white text-emerald-700 ring-1 ring-emerald-600/15">
          <CheckCircle2 aria-hidden="true" className="size-6" />
        </span>
        <h2 className="mt-4 font-heading text-xl font-bold text-slate-900">
          Support ticket submitted
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Reference{" "}
          <span className="font-mono text-xs font-semibold text-slate-800">
            {submitted.id}
          </span>
          . Current status:{" "}
          <span className="font-semibold">{submitted.status}</span>. Replies are
          delivered through your CareSync support conversation.
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-5"
          onClick={() => setSubmitted(null)}
        >
          Send another message
        </Button>
      </div>
    );
  }

  const formKey = user?.id ?? "guest";

  return (
    <div className="rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-card sm:p-8">
      <h2 className="font-heading text-xl font-bold text-slate-900">
        Send us a message
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        Support tickets require a CareSync account. When you are signed in,
        your name and email come from your profile and the ticket is linked to
        your account.
      </p>

      <form
        key={formKey}
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className="mt-6 space-y-4"
      >
        {formError ? (
          <p
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {formError}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="contact-name" label="Name" error={fieldErrors.name} required>
            <Input
              id="contact-name"
              name="name"
              autoComplete="name"
              defaultValue={user?.name ?? ""}
              readOnly={isAuthenticated}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={
                isAuthenticated
                  ? "contact-name-account"
                  : fieldErrors.name
                    ? "contact-name-error"
                    : undefined
              }
            />
            {isAuthenticated ? (
              <p id="contact-name-account" className="text-xs text-slate-500">
                Taken from your signed-in account.
              </p>
            ) : null}
          </FormField>

          <FormField id="contact-email" label="Email" error={fieldErrors.email} required>
            <Input
              id="contact-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              defaultValue={user?.email ?? ""}
              readOnly={isAuthenticated}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={
                isAuthenticated
                  ? "contact-email-account"
                  : fieldErrors.email
                    ? "contact-email-error"
                    : undefined
              }
            />
            {isAuthenticated ? (
              <p id="contact-email-account" className="text-xs text-slate-500">
                Replies go to your account email.
              </p>
            ) : null}
          </FormField>
        </div>

        <FormField
          id="contact-subject"
          label="Subject"
          error={fieldErrors.subject}
          required
        >
          <Input
            id="contact-subject"
            name="subject"
            maxLength={200}
            placeholder="How can we help?"
            aria-invalid={Boolean(fieldErrors.subject)}
            aria-describedby={
              fieldErrors.subject ? "contact-subject-error" : undefined
            }
          />
        </FormField>

        <FormField
          id="contact-message"
          label="Message"
          error={fieldErrors.message}
          hint="Do not include emergency details here. For emergencies, contact local emergency services."
          required
        >
          <Textarea
            id="contact-message"
            name="message"
            maxLength={5000}
            placeholder="Share the details of your question or issue."
            aria-invalid={Boolean(fieldErrors.message)}
            aria-describedby={
              fieldErrors.message
                ? "contact-message-error"
                : "contact-message-hint"
            }
          />
        </FormField>

        <Button
          type="submit"
          className="w-full sm:w-auto"
          disabled={status === "loading"}
          loading={pending}
        >
          <Send aria-hidden="true" />
          {pending
            ? "Submitting…"
            : isAuthenticated
              ? "Submit support ticket"
              : "Sign in to submit"}
        </Button>

        {!isAuthenticated ? (
          <p className="text-xs text-slate-500">
            <Link
              href={loginPathFor("/contact")}
              className="font-semibold text-emerald-700 underline-offset-4 hover:underline"
            >
              Sign in
            </Link>{" "}
            or{" "}
            <Link
              href="/register/patient"
              className="font-semibold text-emerald-700 underline-offset-4 hover:underline"
            >
              create an account
            </Link>{" "}
            to send your ticket.
          </p>
        ) : null}
      </form>
    </div>
  );
}
