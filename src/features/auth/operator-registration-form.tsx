"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { AuthCard } from "@/components/auth/auth-card";
import { FormField } from "@/components/auth/form-field";
import { Input } from "@/components/ui/input";
import { ProfileImageField } from "@/components/auth/profile-image-field";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { RoleSwitch } from "@/components/auth/role-switch";
import { useAuth } from "@/components/providers/auth-provider";
import { FullPageLoading } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api/client";
import {
  fetchDepartments,
  type DepartmentListItem,
} from "@/lib/api/discovery";
import {
  apiFieldErrors,
  authErrorMessageFor,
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
  const { registerOperator, uploadAvatar, status, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const submittingRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [stage, setStage] = useState<"idle" | "registering" | "uploading">(
    "idle",
  );
  const [password, setPassword] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [departments, setDepartments] = useState<DepartmentListItem[] | null>(
    null,
  );
  const [departmentError, setDepartmentError] = useState<string | null>(null);
  const [departmentReloadKey, setDepartmentReloadKey] = useState(0);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const licenseNumberRef = useRef<HTMLInputElement | null>(null);
  const departmentRef = useRef<HTMLSelectElement | null>(null);
  const qualificationsRef = useRef<HTMLInputElement | null>(null);
  const experienceYearsRef = useRef<HTMLInputElement | null>(null);
  const bioRef = useRef<HTMLTextAreaElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const confirmPasswordRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(dashboardPathForRole(user.role));
    }
  }, [status, user, router]);

  useEffect(() => {
    if (fieldErrors.name) nameRef.current?.focus();
    else if (fieldErrors.email) emailRef.current?.focus();
    else if (fieldErrors.licenseNumber) licenseNumberRef.current?.focus();
    else if (fieldErrors.departmentId) departmentRef.current?.focus();
    else if (fieldErrors.qualifications) qualificationsRef.current?.focus();
    else if (fieldErrors.experienceYears) experienceYearsRef.current?.focus();
    else if (fieldErrors.bio) bioRef.current?.focus();
    else if (fieldErrors.password) passwordRef.current?.focus();
    else if (fieldErrors.confirmPassword) confirmPasswordRef.current?.focus();
  }, [fieldErrors]);

  useEffect(() => {
    const controller = new AbortController();

    void fetchDepartments(
      { page: 1, limit: 50 },
      { signal: controller.signal },
    )
      .then((result) => {
        setDepartments(result.items);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDepartmentError(
            "Departments could not be loaded. Check the API and retry.",
          );
        }
      });

    return () => controller.abort();
  }, [departmentReloadKey]);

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
      qualifications: String(formData.get("qualifications") ?? ""),
      experienceYears: String(formData.get("experienceYears") ?? ""),
      bio: String(formData.get("bio") ?? ""),
    });
    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error));
      return;
    }

    submittingRef.current = true;
    setPending(true);
    setStage("registering");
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
        ...(parsed.data.qualifications.length > 0
          ? { qualifications: parsed.data.qualifications }
          : {}),
        ...(parsed.data.experienceYears !== undefined
          ? { experienceYears: parsed.data.experienceYears }
          : {}),
        ...(parsed.data.bio !== undefined ? { bio: parsed.data.bio } : {}),
      });
      // Registration just created an authenticated session, so a
      // device-selected image can now go through the existing upload endpoint.
      let avatarUploadFailed = false;
      if (selectedFile) {
        setStage("uploading");
        try {
          await uploadAvatar(selectedFile);
        } catch {
          avatarUploadFailed = true;
        }
      }
      toast.success(`Welcome to CareSync, ${registered.name}.`);
      if (avatarUploadFailed) {
        toast.error("Profile image upload failed", {
          description:
            "Your account was created successfully. You can add a profile image later.",
        });
      }
      // Operator accounts are always sent to their role dashboard; a safe
      // `next` targeting the patient-only booking route must not be applied.
      router.replace(dashboardPathForRole(registered.role));
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(apiFieldErrors(error));
      }
      toast.error("Could not create your account", {
        description: authErrorMessageFor(error),
      });
    } finally {
      submittingRef.current = false;
      setPending(false);
      setStage("idle");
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
  // FormField renders exactly one error element with id `<field>-error`; the
  // retry control below no longer repeats the message.
  const departmentDescribedBy =
    fieldErrors.departmentId || departmentError
      ? "operator-department-error"
      : "operator-department-hint";

  return (
    <AuthCard
      eyebrow="Doctor / Operator account"
      title="Join CareSync as a doctor"
      description="Create your operator account to manage your schedule, queue, and patient consultations."
      badge={<Badge variant="soft">Professional application</Badge>}
      compact
      className="sm:p-9 lg:[&_input:not([type=file])]:h-9 lg:[&_select]:h-9 lg:[&_textarea]:min-h-16"
      footer={
        <p>
          Already registered?{" "}
          <Link
            href={withNextPath("/login", nextPath)}
            className="font-semibold text-emerald-700 underline-offset-4 hover:underline focus-visible:rounded focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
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
        className="mt-5 space-y-6 lg:mt-3 lg:space-y-2.5"
      >
        <section
          aria-labelledby="operator-personal-heading"
          className="space-y-4 lg:space-y-2.5"
        >
          <div className="lg:flex lg:flex-wrap lg:items-baseline lg:gap-x-2">
            <h2
              id="operator-personal-heading"
              className="font-heading text-sm font-bold tracking-wide text-slate-900 uppercase"
            >
              Personal information
            </h2>
            <p className="mt-1 text-xs text-slate-500 lg:mt-0">
              How patients and the CareSync team reach you.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 lg:gap-3">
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
                ref={nameRef}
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
                ref={emailRef}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? "operator-email-error" : undefined
                }
              />
            </FormField>
          </div>

          <ProfileImageField
            id="operator-avatar"
            avatarUrl={avatarUrl}
            onAvatarUrlChange={setAvatarUrl}
            selectedFile={selectedFile}
            onSelectFile={setSelectedFile}
            error={fieldErrors.avatarUrl}
            disabled={pending}
          />
        </section>

        <div className="border-t border-slate-100" />

        <section
          aria-labelledby="operator-professional-heading"
          className="space-y-4 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0"
        >
          <div className="lg:col-span-2 lg:flex lg:flex-wrap lg:items-baseline lg:gap-x-2">
            <h2
              id="operator-professional-heading"
              className="font-heading text-sm font-bold tracking-wide text-slate-900 uppercase"
            >
              Professional information
            </h2>
            <p className="mt-1 text-xs text-slate-500 lg:mt-0">
              Submitted to the CareSync admin team for verification.
            </p>
          </div>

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
              ref={licenseNumberRef}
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
            error={
              fieldErrors.departmentId ??
              (departmentError
                ? "Departments could not be loaded. Check the API and retry."
                : undefined)
            }
            hint={departmentError ? undefined : departmentHint}
            required
          >
            <div className="space-y-2">
              <Select
                id="operator-department"
                name="departmentId"
                aria-busy={
                  departments === null && departmentError === null
                    ? true
                    : undefined
                }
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
                ref={departmentRef}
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
            id="operator-qualifications"
            label="Professional qualifications"
            error={fieldErrors.qualifications}
            hint="Optional. Comma-separated, for example MBBS, FCPS (Cardiology)."
          >
            <Input
              id="operator-qualifications"
              name="qualifications"
              placeholder="MBBS, FCPS (Cardiology)"
              disabled={pending}
              ref={qualificationsRef}
              aria-invalid={Boolean(fieldErrors.qualifications)}
              aria-describedby={
                fieldErrors.qualifications
                  ? "operator-qualifications-error"
                  : "operator-qualifications-hint"
              }
            />
          </FormField>

          <FormField
            id="operator-experience"
            label="Years of experience"
            error={fieldErrors.experienceYears}
            hint="Optional. Whole years of clinical experience."
          >
            <Input
              id="operator-experience"
              name="experienceYears"
              type="number"
              min={0}
              max={80}
              inputMode="numeric"
              placeholder="10"
              disabled={pending}
              ref={experienceYearsRef}
              aria-invalid={Boolean(fieldErrors.experienceYears)}
              aria-describedby={
                fieldErrors.experienceYears
                  ? "operator-experience-error"
                  : "operator-experience-hint"
              }
            />
          </FormField>

          <FormField
            id="operator-bio"
            label="Professional bio"
            error={fieldErrors.bio}
            hint="Optional. Describe your practice for patients and reviewers."
            className="lg:col-span-2"
          >
            <Textarea
              id="operator-bio"
              name="bio"
              placeholder="Consultant cardiologist with a focus on preventive heart care."
              disabled={pending}
              ref={bioRef}
              aria-invalid={Boolean(fieldErrors.bio)}
              aria-describedby={
                fieldErrors.bio ? "operator-bio-error" : "operator-bio-hint"
              }
            />
          </FormField>
        </section>

        <div className="border-t border-slate-100" />

        <section
          aria-labelledby="operator-security-heading"
          className="space-y-4 lg:space-y-2.5"
        >
          <div className="lg:flex lg:flex-wrap lg:items-baseline lg:gap-x-2">
            <h2
              id="operator-security-heading"
              className="font-heading text-sm font-bold tracking-wide text-slate-900 uppercase"
            >
              Secure your account
            </h2>
            <p className="mt-1 text-xs text-slate-500 lg:mt-0">
              Choose a strong password you do not reuse elsewhere.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 lg:gap-3">
            <FormField
              id="operator-password"
              label="Password"
              error={fieldErrors.password}
              required
            >
              <PasswordInput
                id="operator-password"
                name="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={pending}
                ref={passwordRef}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={passwordDescribedBy}
              />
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
                ref={confirmPasswordRef}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={
                  fieldErrors.confirmPassword
                    ? "operator-confirm-password-error"
                    : undefined
                }
              />
            </FormField>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 lg:col-span-2 lg:py-0.5">
              <PasswordRequirements
                id="operator-password-requirements"
                password={password}
                className="lg:gap-0.5 lg:text-[11px]"
              />
            </div>
          </div>
        </section>

        <Button
          type="submit"
          size="lg"
          className="w-full lg:h-9"
          loading={pending}
        >
          {pending
            ? stage === "uploading"
              ? "Uploading image…"
              : "Submitting application…"
            : "Create operator account"}
        </Button>
      </form>
    </AuthCard>
  );
}
