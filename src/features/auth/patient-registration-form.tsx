"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { AuthCard } from "@/components/auth/auth-card";
import { FormField } from "@/components/auth/form-field";
import { ProfileImageField } from "@/components/auth/profile-image-field";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { RoleSwitch } from "@/components/auth/role-switch";
import { useAuth } from "@/components/providers/auth-provider";
import { FullPageLoading } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/client";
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
import { patientRegistrationFormSchema } from "@/lib/auth/schemas";

export function PatientRegistrationForm() {
  const { registerPatient, uploadAvatar, status, user } = useAuth();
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
  const nameRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const confirmPasswordRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(nextPath ?? dashboardPathForRole(user.role));
    }
  }, [status, user, nextPath, router]);

// Focus first error field after render when errors exist
  useEffect(() => {
    if (fieldErrors.name) nameRef.current?.focus();
    else if (fieldErrors.email) emailRef.current?.focus();
    else if (fieldErrors.password) passwordRef.current?.focus();
    else if (fieldErrors.confirmPassword) confirmPasswordRef.current?.focus();
  }, [fieldErrors]);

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

    submittingRef.current = true;
    setPending(true);
    setStage("registering");
    try {
      const registered = await registerPatient({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        ...(parsed.data.avatarUrl !== undefined
          ? { avatarUrl: parsed.data.avatarUrl }
          : {}),
      });
      // The upload endpoint requires an authenticated session. Registration
      // just created one, so a device-selected image is uploaded now and the
      // Server persists the permanent URL (never the local preview).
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
      router.replace(nextPath ?? dashboardPathForRole(registered.role));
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
      fieldErrors.password ? "patient-password-error" : null,
      "patient-password-requirements",
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <AuthCard
      eyebrow="Patient account"
      title="Create your patient account"
      description="Book verified specialists, keep your care history together, and manage appointments in one place."
      badge={<Badge variant="soft">New patient</Badge>}
      compact
      className="sm:p-9 lg:[&_input:not([type=file])]:h-9 lg:[&_select]:h-9"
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
      <RoleSwitch active="patient" nextPath={nextPath} />

      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className="mt-5 space-y-6 lg:mt-3 lg:space-y-2.5"
      >
        <section
          aria-labelledby="patient-details-heading"
          className="space-y-4 lg:space-y-2.5"
        >
          <div className="lg:flex lg:flex-wrap lg:items-baseline lg:gap-x-2">
            <h2
              id="patient-details-heading"
              className="font-heading text-sm font-bold tracking-wide text-slate-900 uppercase"
            >
              Your details
            </h2>
            <p className="mt-1 text-xs text-slate-500 lg:mt-0">
              Tell us who you are and how to reach you.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 lg:gap-3">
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
                ref={nameRef}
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
                ref={emailRef}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? "patient-email-error" : undefined
                }
              />
            </FormField>
          </div>

          <ProfileImageField
            id="patient-avatar"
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
          aria-labelledby="patient-security-heading"
          className="space-y-4 lg:space-y-2.5"
        >
          <div className="lg:flex lg:flex-wrap lg:items-baseline lg:gap-x-2">
            <h2
              id="patient-security-heading"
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
              id="patient-password"
              label="Password"
              error={fieldErrors.password}
              required
            >
              <PasswordInput
                id="patient-password"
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
                ref={confirmPasswordRef}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={
                  fieldErrors.confirmPassword
                    ? "patient-confirm-password-error"
                    : undefined
                }
              />
            </FormField>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 lg:col-span-2 lg:py-0.5">
              <PasswordRequirements
                id="patient-password-requirements"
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
              : "Creating account"
            : "Create patient account"}
        </Button>
      </form>
    </AuthCard>
  );
}
