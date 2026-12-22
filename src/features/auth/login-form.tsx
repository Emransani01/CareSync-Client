"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { AuthCard } from "@/components/auth/auth-card";
import { FormField } from "@/components/auth/form-field";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { PasswordInput } from "@/components/auth/password-input";
import { useAuth } from "@/components/providers/auth-provider";
import { LoadingState } from "@/components/shared/loading-state";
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
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(nextPath ?? dashboardPathForRole(user.role));
    }
  }, [status, user, nextPath, router]);

  if (status === "loading") {
    return <LoadingState label="Checking your session…" />;
  }
  if (user) {
    return <LoadingState label="Redirecting…" />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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
      setPending(false);
    }
  };

  return (
    <AuthCard
      title="Welcome back"
      description="Sign in to manage appointments, consultations, and your CareSync profile."
      footer={
        <div className="space-y-2">
          <p>
            New to CareSync?{" "}
            <Link
              href={withNextPath("/register/patient", nextPath)}
              className="font-semibold text-emerald-700 underline-offset-4 hover:underline"
            >
              Create a patient account
            </Link>
          </p>
          <p>
            A doctor or clinic?{" "}
            <Link
              href={withNextPath("/register/operator", nextPath)}
              className="font-semibold text-emerald-700 underline-offset-4 hover:underline"
            >
              Register as an operator
            </Link>
          </p>
        </div>
      }
    >
      <form noValidate onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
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
          className="w-full"
          disabled={pending}
          aria-busy={pending}
        >
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
          or
        </span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <GoogleAuthButton nextPath={nextPath} disabled={pending} />
    </AuthCard>
  );
}
