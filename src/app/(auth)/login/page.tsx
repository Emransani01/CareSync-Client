import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageLoading } from "@/components/shared/loading-state";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your CareSync patient, doctor, or admin account.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<FullPageLoading label="Loading sign-in…" />}>
      <LoginForm />
    </Suspense>
  );
}
