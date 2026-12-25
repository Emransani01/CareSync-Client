"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { AuthCard } from "@/components/auth/auth-card";
import { FormField } from "@/components/auth/form-field";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { PasswordInput } from "@/components/auth/password-input";
import { useAuth } from "@/components/providers/auth-provider";
import { FullPageLoading } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
import {
  apiFieldErrors,
  errorMessageFor,
  zodFieldErrors,
  type FieldErrors,
} from "@/lib/auth/form-errors";
import { dashboardPathForRole, safeNextPath, withNextPath } from "@/lib/auth/roles";
import { loginFormSchema } from "@/lib/auth/schemas";

export function LoginForm() {
  const { login, status, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const submittingRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(nextPath ?? dashboardPathForRole(user.role));
    }
  }, [status, user, nextPath, router]);

  if (status === "loading") {
    return (
      <FullPageLoading
        label="Checking your session…"
        description="Restoring your secure CareSync sign-in state."
      />
    );
  }
  if (user) {
    return (
      <FullPageLoading
        label="Redirecting…"
        description="Opening your CareSync workspace."
      />
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }
    setFormError(null);
    setFieldErrors({});
    const formData = new FormData(event.currentTarget);
    const parsed = loginFormSchema.safeParse({
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    });
    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error));
      return;
    }

    submittingRef.current = true;
    setPending(true);
    try {
      const signedIn = await login(parsed.data);
      toast.success(`Welcome back, ${signedIn.name}.`);
      router.replace(nextPath ?? dashboardPathForRole(signedIn.role));
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(apiFieldErrors(error));
      }
      const message = errorMessageFor(error);
      setFormError(message);
      toast.error("Sign-in failed", { description: message });
    } finally {
      submittingRef.current = false;
      setPending(false);
    }
  };

  return (
    <AuthCard
      eyebrow="Welcome back"
      title="Sign in to CareSync"
      description="Access your appointments, consultations, prescriptions, and care profile in one secure place."
      badge={<Badge variant="soft">Patient · Doctor · Admin</Badge>}
      variant="plain"
      footer={
        <p className="text-center">
          <span className="text-slate-500">Not a member?</span>{" "}
          <Link
            href={withNextPath("/register/patient", nextPath)}
            className="font-semibold text-emerald-700 underline-offset-4 hover:underline focus-visible:rounded focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
          >
            Create New Account
          </Link>
        </p>
      }
    >
      <form noValidate onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
        {formError ? (
          <p
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {formError}
          </p>
        ) : null}

        <FormField
          id="login-email"
          label="Email address"
          error={fieldErrors.email}
          required
        >
          <Input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={
              fieldErrors.email ? "login-email-error" : undefined
            }
          />
        </FormField>

        <FormField
          id="login-password"
          label="Password"
          error={fieldErrors.password}
          required
        >
          <PasswordInput
            id="login-password"
            name="password"
            autoComplete="current-password"
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "login-password-error" : undefined
            }
          />
        </FormField>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={pending}
        >
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
          or continue with
        </span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <GoogleAuthButton nextPath={nextPath} disabled={pending} />
      <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
        <ShieldCheck aria-hidden="true" className="size-3.5 text-emerald-600" />
        Secure sign-in for patients, doctors, and administrators.
      </p>
    </AuthCard>
  );
}
