import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { PatientOverview } from "@/features/dashboard/patient/patient-overview";

export const metadata: Metadata = { title: "Patient dashboard" };

export default function PatientDashboardPage() {
  return (
    <RequireAuth allowedRoles={["patient"]}>
      <PatientOverview />
    </RequireAuth>
  );
}
