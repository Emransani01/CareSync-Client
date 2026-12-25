import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageLoading } from "@/components/shared/loading-state";
import { OperatorRegistrationForm } from "@/features/auth/operator-registration-form";

export const metadata: Metadata = {
  title: "Doctor registration",
  description: "Create a CareSync doctor or operator account.",
};

export default function OperatorRegistrationPage() {
  return (
    <Suspense fallback={<FullPageLoading label="Loading registration…" />}>
      <OperatorRegistrationForm />
    </Suspense>
  );
}
