"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock3,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/components/providers/auth-provider";
import { FullPageLoading } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { getPayment } from "@/lib/api/payments";
import { dashboardPathForRole, loginPathFor } from "@/lib/auth/roles";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { checkoutSessionMatches } from "./checkout-context";
import { useCheckoutContext } from "./use-checkout-context";

export type PaymentResultKind = "success" | "cancel" | "fail";

type PanelTone = "success" | "error" | "warning" | "info";

const TONE_STYLES: Record<
  PanelTone,
  { wrapper: string; icon: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    wrapper: "border-emerald-200 bg-emerald-50/70",
    icon: "bg-white text-emerald-700 ring-emerald-600/15",
    Icon: CheckCircle2,
  },
  error: {
    wrapper: "border-rose-200 bg-rose-50/70",
    icon: "bg-white text-rose-600 ring-rose-600/15",
    Icon: XCircle,
  },
  warning: {
    wrapper: "border-amber-200 bg-amber-50/70",
    icon: "bg-white text-amber-700 ring-amber-600/15",
    Icon: Clock3,
  },
  info: {
    wrapper: "border-sky-200 bg-sky-50/70",
    icon: "bg-white text-sky-700 ring-sky-600/15",
    Icon: ShieldAlert,
  },
};

function ResultPanel({
  tone,
  title,
  description,
  children,
}: {
  tone: PanelTone;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  const style = TONE_STYLES[tone];
  const Icon = style.Icon;
  return (
    <section
      aria-labelledby="payment-result-heading"
      className={`mx-auto max-w-2xl rounded-[2rem] border p-6 shadow-card sm:p-8 ${style.wrapper}`}
    >
      <span
        className={`inline-flex size-12 items-center justify-center rounded-2xl ring-1 ${style.icon}`}
      >
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <h1
        id="payment-result-heading"
        className="mt-4 font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
      >
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
        {description}
      </p>
      {children ? <div className="mt-5">{children}</div> : null}
    </section>
  );
}

function NavigationActions({ appointmentId }: { appointmentId?: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {appointmentId ? (
        <ButtonLink href={`/dashboard/patient/appointments/${appointmentId}`}>
          View appointment
        </ButtonLink>
      ) : null}
      <ButtonLink href="/dashboard/patient/appointments" variant="outline">
        My appointments
      </ButtonLink>
      <ButtonLink href="/dashboard/patient/payments" variant="outline">
        Payment history
      </ButtonLink>
    </div>
  );
}

function describeVerificationError(error: Error | null): {
  title: string;
  description: string;
  showSignIn: boolean;
} {
  const fallback =
    "The CareSync Server did not return a payment status. Please try again.";
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return {
        title: "Sign in to verify this payment",
        description:
          "Your session has expired or is no longer available. Sign in again with the patient account that made this booking.",
        showSignIn: true,
      };
    }
    if (error.status === 403) {
      return {
        title: "This account cannot verify this payment",
        description:
          "Sign in with the patient account that made this booking to check its payment status.",
        showSignIn: true,
      };
    }
    if (error.status === 404 || error.code === "RESOURCE_NOT_FOUND") {
      return {
        title: "Payment not found for this account",
        description:
          "CareSync could not find this payment in your patient account. It may belong to another account, or the checkout reference is no longer valid.",
        showSignIn: false,
      };
    }
    if (error.code === "INVALID_RESPONSE") {
      return {
        title: "We could not verify this payment",
        description:
          "CareSync returned an unexpected payment record. No payment status was assumed. Please try again.",
        showSignIn: false,
      };
    }
    return {
      title: "We could not verify this payment",
      description: error.message || fallback,
      showSignIn: false,
    };
  }
  return {
    title: "We could not verify this payment",
    description: error?.message || fallback,
    showSignIn: false,
  };
}

function PaymentVerifier({
  paymentId,
  appointmentId,
  kind,
  signInPath,
}: {
  paymentId: string;
  appointmentId: string;
  kind: PaymentResultKind;
  signInPath: string;
}) {
  const authorized = useAuthorizedRequest();
  const attemptsRef = useRef(0);
  const notifiedRef = useRef(false);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) => getPayment(paymentId, token, { signal })),
    [authorized, paymentId],
  );
  const resource = useApiResource(loader);
  const reload = resource.reload;

  const verifiedPayment =
    resource.data && resource.data.appointmentId === appointmentId
      ? resource.data
      : null;
  const appointmentMismatch =
    resource.data !== null &&
    resource.data !== undefined &&
    resource.data.appointmentId !== appointmentId;

  // Webhooks may arrive slightly after the browser returns from Stripe, so
  // poll up to six times while the record is still non-terminal.
  useEffect(() => {
    if (!verifiedPayment) {
      return;
    }
    const terminal =
      verifiedPayment.settlementStatus === "paid" ||
      verifiedPayment.status === "failed" ||
      verifiedPayment.status === "cancelled";
    if (terminal || attemptsRef.current >= 6) {
      return;
    }
    const timer = window.setTimeout(() => {
      attemptsRef.current += 1;
      reload();
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [verifiedPayment, reload]);

  useEffect(() => {
    if (
      verifiedPayment?.settlementStatus === "paid" &&
      !notifiedRef.current
    ) {
      notifiedRef.current = true;
      toast.success("Payment verified");
    }
  }, [verifiedPayment]);

  if (appointmentMismatch) {
    return (
      <ResultPanel
        tone="error"
        title="This payment reference does not match your stored checkout"
        description="The payment returned by CareSync belongs to a different appointment than the checkout saved in this tab. Open My appointments to verify the correct payment."
      >
        <NavigationActions />
      </ResultPanel>
    );
  }

  if (resource.isError) {
    const outcome = describeVerificationError(resource.error);
    return (
      <ResultPanel
        tone="error"
        title={outcome.title}
        description={outcome.description}
      >
        <div className="flex flex-wrap gap-2">
          {outcome.showSignIn ? (
            <ButtonLink href={signInPath}>Sign in</ButtonLink>
          ) : null}
          <Button type="button" onClick={reload}>
            Try again
          </Button>
          <NavigationActions />
        </div>
      </ResultPanel>
    );
  }

  const payment = verifiedPayment;
  if (!payment) {
    return (
      <FullPageLoading
        label="Verifying your payment with CareSync…"
        description="Confirming the latest payment status with the Server."
      />
    );
  }

  const paid = payment.settlementStatus === "paid";
  const failed = payment.status === "failed";
  const cancelled = payment.status === "cancelled";
  const verifiedAppointmentId = payment.appointmentId;

  const statusStrip = (
    <dl className="grid gap-2 rounded-2xl border border-slate-200 bg-white/80 p-4 text-sm sm:grid-cols-2">
      <div>
        <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
          Verified Server status
        </dt>
        <dd className="mt-0.5 flex flex-wrap items-center gap-1.5 font-semibold text-slate-800">
          <Badge variant="outline" className="capitalize">
            {payment.status.replaceAll("_", " ")}
          </Badge>
          <Badge
            variant="outline"
            className={
              paid
                ? "border-emerald-600/20 bg-emerald-50 text-emerald-800"
                : "border-amber-600/20 bg-amber-50 text-amber-800"
            }
          >
            {paid ? "Paid" : "Unpaid"}
          </Badge>
        </dd>
      </div>
      <div>
        <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
          Amount
        </dt>
        <dd className="mt-0.5 font-semibold text-slate-800">
          {payment.amount.display}
        </dd>
      </div>
      <div>
        <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
          Transaction ID
        </dt>
        <dd className="mt-0.5 font-mono text-xs break-all text-slate-700">
          {payment.transactionId ?? "Not assigned"}
        </dd>
      </div>
      <div>
        <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
          Last checked
        </dt>
        <dd className="mt-0.5 text-slate-700">
          {formatDateTime(payment.updatedAt)}
        </dd>
      </div>
    </dl>
  );

  const checkAgain = (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        attemptsRef.current = 0;
        reload();
      }}
      loading={resource.isLoading}
    >
      {resource.isLoading ? "Checking…" : "Check again"}
    </Button>
  );

  if (paid) {
    const paidTitle =
      payment.status === "paid"
        ? "Payment verified"
        : payment.status === "partially_refunded"
          ? "Payment verified — partial refund recorded"
          : "Payment verified — refund recorded";
    const paidDescription =
      payment.status === "paid"
        ? "The CareSync Server confirmed your payment. Check My appointments for the current booking status."
        : "The CareSync Server confirms this payment and records a refund against it. Check My appointments for the current booking status.";
    return (
      <ResultPanel
        tone="success"
        title={paidTitle}
        description={paidDescription}
      >
        <div className="space-y-4">
          {statusStrip}
          {payment.paidAt ? (
            <p className="text-xs text-slate-500">
              Paid at {formatDateTime(payment.paidAt)}.
            </p>
          ) : null}
          <NavigationActions appointmentId={verifiedAppointmentId} />
        </div>
      </ResultPanel>
    );
  }

  if (failed) {
    return (
      <ResultPanel
        tone="error"
        title="Payment failed"
        description="The Server reports that this payment attempt failed. No appointment was confirmed from it."
      >
        <div className="space-y-4">
          {statusStrip}
          <div className="flex flex-wrap gap-2">
            <ButtonLink
              href={`/dashboard/patient/appointments/${verifiedAppointmentId}`}
            >
              Try payment again
            </ButtonLink>
            {checkAgain}
            <NavigationActions appointmentId={verifiedAppointmentId} />
          </div>
        </div>
      </ResultPanel>
    );
  }

  if (cancelled) {
    return (
      <ResultPanel
        tone="warning"
        title="Checkout expired or cancelled"
        description="The Server reports this checkout as cancelled or expired. No payment was completed for it."
      >
        <div className="space-y-4">
          {statusStrip}
          <div className="flex flex-wrap gap-2">
            <ButtonLink
              href={`/dashboard/patient/appointments/${verifiedAppointmentId}`}
            >
              Start a new checkout
            </ButtonLink>
            {checkAgain}
            <NavigationActions appointmentId={verifiedAppointmentId} />
          </div>
        </div>
      </ResultPanel>
    );
  }

  // Non-terminal / unpaid states: never claim success.
  const title =
    kind === "success"
      ? "Payment awaiting verification"
      : kind === "cancel"
        ? "Checkout not completed"
        : "Payment not completed yet";
  const description =
    kind === "success"
      ? "Your browser returned from Stripe, but the CareSync Server has not recorded a verified payment yet. This can take a few seconds while the signed webhook arrives."
      : "No verified payment is recorded for this checkout. If you completed payment, use Check again; otherwise return to the appointment to retry.";
  return (
    <ResultPanel tone="warning" title={title} description={description}>
      <div className="space-y-4">
        {statusStrip}
        <div className="flex flex-wrap gap-2">
          {checkAgain}
          <NavigationActions appointmentId={verifiedAppointmentId} />
        </div>
        <p className="text-xs text-slate-500">
          Automatic checks run for a short time while this page is open. Use
          Check again after the payment webhook has been processed.
        </p>
      </div>
    </ResultPanel>
  );
}

/**
 * Shared payment return experience. The URL is never trusted for status: the
 * payment id comes from this tab's stored checkout and the state from the
 * authenticated patient-only Server API. Only a verified Server payment record
 * for the same appointment as the stored checkout can show a paid result.
 */
export function PaymentResult({ kind }: { kind: PaymentResultKind }) {
  const { status, user } = useAuth();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const context = useCheckoutContext();
  const sessionId = searchParams.get("session_id");
  const nextPath = `${pathname}${
    searchParams.toString() ? `?${searchParams.toString()}` : ""
  }`;

  if (status === "loading") {
    return (
      <FullPageLoading
        label="Restoring your secure session…"
        description="Checking that you are signed in before verifying this payment."
      />
    );
  }

  if (!context) {
    return (
      <ResultPanel
        tone="info"
        title="We could not identify this checkout"
        description="This browser tab has no stored checkout reference. To avoid guessing, open your appointments and verify the payment status there."
      >
        <NavigationActions />
      </ResultPanel>
    );
  }

  if (!checkoutSessionMatches(context, sessionId)) {
    return (
      <ResultPanel
        tone="warning"
        title="This payment link does not match your checkout"
        description="The Stripe session in the URL differs from the checkout started in this tab. Open your appointments to verify the correct payment."
      >
        <NavigationActions />
      </ResultPanel>
    );
  }

  if (status !== "authenticated" || !user) {
    return (
      <ResultPanel
        tone="info"
        title="Sign in to verify this payment"
        description="Payment status is read from your CareSync account, never from the URL. Sign in with the account that made this booking."
      >
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={loginPathFor(nextPath)}>Sign in</ButtonLink>
          <ButtonLink href="/" variant="outline">
            Back to home
          </ButtonLink>
        </div>
      </ResultPanel>
    );
  }

  if (user.role !== "patient") {
    return (
      <ResultPanel
        tone="info"
        title="Use a patient account to verify this payment"
        description="Only the patient who made this booking can read its payment status. Sign in as the patient account that made this booking."
      >
        <ButtonLink href={dashboardPathForRole(user.role)}>
          Go to your dashboard
        </ButtonLink>
      </ResultPanel>
    );
  }

  return (
    <PaymentVerifier
      key={context.paymentId}
      paymentId={context.paymentId}
      appointmentId={context.appointmentId}
      kind={kind}
      signInPath={loginPathFor(nextPath)}
    />
  );
}
