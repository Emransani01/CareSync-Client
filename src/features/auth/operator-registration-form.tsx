"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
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
import { Select } from "@/components/ui/select";
import { ApiError } from "@/lib/api/client";
import {
  fetchDepartments,
  type DepartmentListItem,
} from "@/lib/api/discovery";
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
import { operatorRegistrationFormSchema } from "@/lib/auth/schemas";

export function OperatorRegistrationForm() {
  const { registerOperator, status, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const [pending, setPending] = useState(false);
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [departments, setDepartments] = useState<DepartmentListItem[] | null>(
    null,
  );
  const [departmentError, setDepartmentError] = useState<string | null>(null);
  const [departmentReloadKey, setDepartmentReloadKey] = useState(0);

  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(dashboardPathForRole(user.role));
    }
  }, [status, user, router]);

  useEffect(() => {
    const controller = new AbortController();
    fetchDepartments({ page: 1, limit: 50 }, { signal: controller.signal })
      .then((result) => setDepartments(result.items))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setDepartmentError(errorMessageFor(error));
      });
    return () => controller.abort();
  }, [departmentReloadKey]);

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
    const parsed = operatorRegistrationFormSchema.safeParse({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      confirmPassword: String(formData.get("confirmPassword") ?? ""),
      avatarUrl: String(formData.get("avatarUrl") ?? ""),
      licenseNumber: String(formData.get("licenseNumber") ?? ""),
      departmentId: String(formData.get("departmentId") ?? ""),
    });
    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error));
      return;
    }

    setPending(true);
    try {
      const registered = await registerOperator({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        licenseNumber: parsed.data.licenseNumber,
        departmentId: parsed.data.departmentId,
        ...(parsed.data.avatarUrl !== undefined
          ? { avatarUrl: parsed.data.avatarUrl }
          : {}),
      });
      toast.success(`Welcome to CareSync, ${registered.name}.`);
      // Operator accounts are always sent to their role dashboard; a safe
      // `next` targeting the patient-only booking route must not be applied.
      router.replace(dashboardPathForRole(registered.role));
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
      fieldErrors.password ? "operator-password-error" : null,
      "operator-password-requirements",
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  const departmentHint =
    departments === null && !departmentError
      ? "Loading departments…"
      : departments !== null && departments.length === 0
        ? "No departments are available yet. Try again later."
        : "Choose the department you practise in.";
  const departmentDescribedBy = fieldErrors.departmentId
    ? "operator-department-error"
    : departmentError
      ? "operator-department-api-error"
      : "operator-department-hint";

  return (
    <AuthCard
      title="Join CareSync as a doctor"
      description="Create your operator account to manage your schedule, queue, and patient consultations."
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
      <RoleSwitch active="operator" nextPath={nextPath} />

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
          id="operator-name"
          label="Full name"
          error={fieldErrors.name}
          required
        >
          <Input
            id="operator-name"
            name="name"
            autoComplete="name"
            placeholder="Dr. Arif Hossain"
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={
              fieldErrors.name ? "operator-name-error" : undefined
            }
          />
        </FormField>

        <FormField
          id="operator-email"
          label="Email address"
          error={fieldErrors.email}
          required
        >
          <Input
            id="operator-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="doctor@example.com"
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={
              fieldErrors.email ? "operator-email-error" : undefined
            }
          />
        </FormField>

        <FormField
          id="operator-license"
          label="Medical license number"
          error={fieldErrors.licenseNumber}
          hint="Required for verification by the CareSync admin team."
          required
        >
          <Input
            id="operator-license"
            name="licenseNumber"
            autoComplete="off"
            placeholder="BMDC registration number"
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.licenseNumber)}
            aria-describedby={
              fieldErrors.licenseNumber
                ? "operator-license-error"
                : "operator-license-hint"
            }
          />
        </FormField>

        <FormField
          id="operator-department"
          label="Department"
          error={fieldErrors.departmentId ?? departmentError ?? undefined}
          hint={departmentError ? undefined : departmentHint}
          required
        >
          <div className="space-y-2">
            <Select
              id="operator-department"
              name="departmentId"
              disabled={
                pending ||
                departments === null ||
                departmentError !== null ||
                departments.length === 0
              }
              aria-invalid={Boolean(
                fieldErrors.departmentId ?? departmentError,
              )}
              aria-describedby={departmentDescribedBy}
            >
              <option value="">
                {departments === null
                  ? "Loading departments…"
                  : departments.length === 0
                    ? "No departments available"
                    : "Select a department"}
              </option>
              {departments?.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
            {departmentError ? (
              <div className="flex items-center gap-3">
                <p
                  id="operator-department-api-error"
                  className="text-xs text-rose-600"
                >
                  Departments could not be loaded. Check the API and retry.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setDepartments(null);
                    setDepartmentError(null);
                    setDepartmentReloadKey((value) => value + 1);
                  }}
                >
                  <RefreshCw aria-hidden="true" />
                  Retry
                </Button>
              </div>
            ) : null}
          </div>
        </FormField>

        <FormField
          id="operator-avatar"
          label="Profile image URL"
          error={fieldErrors.avatarUrl}
          hint="Optional. A public http(s) image URL; you can update it later."
        >
          <Input
            id="operator-avatar"
            name="avatarUrl"
            type="url"
            inputMode="url"
            autoComplete="url"
            placeholder="https://example.com/avatar.png"
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.avatarUrl)}
            aria-describedby={
              fieldErrors.avatarUrl
                ? "operator-avatar-error"
                : "operator-avatar-hint"
            }
          />
        </FormField>

        <FormField
          id="operator-password"
          label="Password"
          error={fieldErrors.password}
          required
        >
          <div className="space-y-2">
            <PasswordInput
              id="operator-password"
              name="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={pending}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={passwordDescribedBy}
            />
            <PasswordRequirements
              id="operator-password-requirements"
              password={password}
            />
          </div>
        </FormField>

        <FormField
          id="operator-confirm-password"
          label="Confirm password"
          error={fieldErrors.confirmPassword}
          required
        >
          <PasswordInput
            id="operator-confirm-password"
            name="confirmPassword"
            autoComplete="new-password"
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            aria-describedby={
              fieldErrors.confirmPassword
                ? "operator-confirm-password-error"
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
          {pending ? "Submitting application…" : "Create operator account"}
        </Button>
      </form>
    </AuthCard>
  );
}
