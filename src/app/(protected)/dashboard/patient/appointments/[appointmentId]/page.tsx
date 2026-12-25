import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { PatientAppointmentDetail } from "@/features/dashboard/patient/patient-appointment-detail";

export const metadata: Metadata = { title: "Appointment details" };

export default async function PatientAppointmentDetailPage({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const { appointmentId } = await params;
  return (
    <RequireAuth allowedRoles={["patient"]}>
      <PatientAppointmentDetail appointmentId={appointmentId} />
    </RequireAuth>
  );
}
