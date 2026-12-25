import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { PatientPayments } from "@/features/dashboard/patient/patient-payments";

export const metadata: Metadata = { title: "Payment history" };

export default function PatientPaymentsPage() {
  return (
    <RequireAuth allowedRoles={["patient"]}>
      <PatientPayments />
    </RequireAuth>
  );
}
