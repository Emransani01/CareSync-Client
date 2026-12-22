import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { OperatorQueue } from "@/features/dashboard/operator/queue/operator-queue";

export const metadata: Metadata = { title: "Patient queue" };

export default function OperatorQueuePage() {
  return (
    <RequireAuth allowedRoles={["operator"]}>
      <OperatorQueue />
    </RequireAuth>
  );
}
