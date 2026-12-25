import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { OperatorClinics } from "@/features/dashboard/operator/clinics/operator-clinics";

export const metadata: Metadata = { title: "My clinics" };

export default function OperatorClinicsPage() {
  return (
    <RequireAuth allowedRoles={["operator"]}>
      <OperatorClinics />
    </RequireAuth>
  );
}
