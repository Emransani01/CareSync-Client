import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { OperatorSchedule } from "@/features/dashboard/operator/schedule/operator-schedule";

export const metadata: Metadata = { title: "Schedule and slots" };

export default function OperatorSchedulePage() {
  return (
    <RequireAuth allowedRoles={["operator"]}>
      <OperatorSchedule />
    </RequireAuth>
  );
}
