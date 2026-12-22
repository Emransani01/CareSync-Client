import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { PatientAppointments } from "@/features/dashboard/patient/patient-appointments";

export const metadata: Metadata = { title: "My appointments" };

export default function PatientAppointmentsPage() {
  return (
    <RequireAuth allowedRoles={["patient"]}>
      <PatientAppointments />
    </RequireAuth>
  );
}
