import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { AdminClinics } from "@/features/dashboard/admin/clinics/admin-clinics";

export const metadata: Metadata = { title: "Clinic management" };

export default function AdminClinicsPage() {
  return (
    <RequireAuth allowedRoles={["admin"]}>
      <AdminClinics />
    </RequireAuth>
  );
}
