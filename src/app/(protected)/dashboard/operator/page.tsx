import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { OperatorOverview } from "@/features/dashboard/operator/operator-overview";

export const metadata: Metadata = { title: "Operator dashboard" };

export default function OperatorDashboardPage() {
  return (
    <RequireAuth allowedRoles={["operator"]}>
      <OperatorOverview />
    </RequireAuth>
  );
}
