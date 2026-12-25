import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageLoading } from "@/components/shared/loading-state";
import { PatientRegistrationForm } from "@/features/auth/patient-registration-form";

export const metadata: Metadata = {
  title: "Patient registration",
  description: "Create a CareSync patient account.",
};

export default function PatientRegistrationPage() {
  return (
    <Suspense fallback={<FullPageLoading label="Loading registration…" />}>
      <PatientRegistrationForm />
    </Suspense>
  );
}
