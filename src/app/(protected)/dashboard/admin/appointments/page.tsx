import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { AdminAppointments } from "@/features/dashboard/admin/appointments/admin-appointments";

export const metadata: Metadata = { title: "Appointment oversight" };

export default function AdminAppointmentsPage() {
  return (
    <RequireAuth allowedRoles={["admin"]}>
      <AdminAppointments />
    </RequireAuth>
  );
}
