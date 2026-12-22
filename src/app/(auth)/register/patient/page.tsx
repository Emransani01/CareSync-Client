import type { Metadata } from "next";
import { Suspense } from "react";

import { LoadingState } from "@/components/shared/loading-state";
import { PatientRegistrationForm } from "@/features/auth/patient-registration-form";

export const metadata: Metadata = {
  title: "Patient registration",
  description: "Create a CareSync patient account.",
};

export default function PatientRegistrationPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading registration…" />}>
      <PatientRegistrationForm />
    </Suspense>
  );
}
