import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { AdminOperatorDetail } from "@/features/dashboard/admin/operators/admin-operator-detail";

export const metadata: Metadata = { title: "Operator review" };

export default async function AdminOperatorDetailPage({
  params,
}: {
  params: Promise<{ operatorId: string }>;
}) {
  const { operatorId } = await params;
  return (
    <RequireAuth allowedRoles={["admin"]}>
      <AdminOperatorDetail operatorId={operatorId} />
    </RequireAuth>
  );
}
