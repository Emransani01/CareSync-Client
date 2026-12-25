import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { OperatorAnalytics } from "@/features/dashboard/operator/analytics/operator-analytics";

export const metadata: Metadata = { title: "Operator analytics" };

export default function OperatorAnalyticsPage() {
  return (
    <RequireAuth allowedRoles={["operator"]}>
      <OperatorAnalytics />
    </RequireAuth>
  );
}
