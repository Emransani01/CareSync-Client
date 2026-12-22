"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { AuthCard } from "@/components/auth/auth-card";
import { FormField } from "@/components/auth/form-field";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { RoleSwitch } from "@/components/auth/role-switch";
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
import {
  dashboardPathForRole,
  safeNextPath,
  withNextPath,
} from "@/lib/auth/roles";
import { patientRegistrationFormSchema } from "@/lib/auth/schemas";

export function PatientRegistrationForm() {
  const { registerPatient, status, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const [pending, setPending] = useState(false);
  const [password, setPassword] = useState("");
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
    const parsed = patientRegistrationFormSchema.safeParse({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      confirmPassword: String(formData.get("confirmPassword") ?? ""),
      avatarUrl: String(formData.get("avatarUrl") ?? ""),
    });
    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error));
      return;
    }

    setPending(true);
    try {
      const registered = await registerPatient({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        ...(parsed.data.avatarUrl !== undefined
          ? { avatarUrl: parsed.data.avatarUrl }
          : {}),
      });
      toast.success(`Welcome to CareSync, ${registered.name}.`);
      router.replace(nextPath ?? dashboardPathForRole(registered.role));
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(apiFieldErrors(error));
      }
      const message = errorMessageFor(error);
      setFormError(message);
      toast.error("Registration failed", { description: message });
    } finally {
      setPending(false);
    }
  };

  const passwordDescribedBy =
    [
      fieldErrors.password ? "patient-password-error" : null,
      "patient-password-requirements",
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <AuthCard
      title="Create your patient account"
      description="Book verified specialists, keep your care history together, and manage appointments in one place."
      footer={
        <p>
          Already registered?{" "}
          <Link
            href={withNextPath("/login", nextPath)}
            className="font-semibold text-emerald-700 underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <RoleSwitch active="patient" nextPath={nextPath} />

      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className="mt-5 space-y-4"
      >
        {formError ? (
          <p
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {formError}
          </p>
        ) : null}

        <FormField
          id="patient-name"
          label="Full name"
          error={fieldErrors.name}
          required
        >
          <Input
            id="patient-name"
            name="name"
            autoComplete="name"
            placeholder="Ayesha Rahman"
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={
              fieldErrors.name ? "patient-name-error" : undefined
            }
          />
        </FormField>

        <FormField
          id="patient-email"
          label="Email address"
          error={fieldErrors.email}
          required
        >
          <Input
            id="patient-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={
              fieldErrors.email ? "patient-email-error" : undefined
            }
          />
        </FormField>

        <FormField
          id="patient-avatar"
          label="Profile image URL"
          error={fieldErrors.avatarUrl}
          hint="Optional. A public http(s) image URL; you can update it later."
        >
          <Input
            id="patient-avatar"
            name="avatarUrl"
            type="url"
            inputMode="url"
            autoComplete="url"
            placeholder="https://example.com/avatar.png"
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.avatarUrl)}
            aria-describedby={
              fieldErrors.avatarUrl
                ? "patient-avatar-error"
                : "patient-avatar-hint"
            }
          />
        </FormField>

        <FormField
          id="patient-password"
          label="Password"
          error={fieldErrors.password}
          required
        >
          <div className="space-y-2">
            <PasswordInput
              id="patient-password"
              name="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={pending}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={passwordDescribedBy}
            />
            <PasswordRequirements
              id="patient-password-requirements"
              password={password}
            />
          </div>
        </FormField>

        <FormField
          id="patient-confirm-password"
          label="Confirm password"
          error={fieldErrors.confirmPassword}
          required
        >
          <PasswordInput
            id="patient-confirm-password"
            name="confirmPassword"
            autoComplete="new-password"
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            aria-describedby={
              fieldErrors.confirmPassword
                ? "patient-confirm-password-error"
                : undefined
            }
          />
        </FormField>

        <Button
          type="submit"
          className="w-full"
          disabled={pending}
          aria-busy={pending}
        >
          {pending ? "Creating account…" : "Create patient account"}
        </Button>
      </form>
    </AuthCard>
  );
}
