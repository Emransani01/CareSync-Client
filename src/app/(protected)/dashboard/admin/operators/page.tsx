import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { AdminOperators } from "@/features/dashboard/admin/operators/admin-operators";

export const metadata: Metadata = { title: "Doctor management" };

export default function AdminOperatorsPage() {
  return (
    <RequireAuth allowedRoles={["admin"]}>
      <AdminOperators />
    </RequireAuth>
  );
}
