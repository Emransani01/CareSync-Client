import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { AdminOverview } from "@/features/dashboard/admin/admin-overview";

export const metadata: Metadata = { title: "Admin dashboard" };

export default function AdminDashboardPage() {
  return (
    <RequireAuth allowedRoles={["admin"]}>
      <AdminOverview />
    </RequireAuth>
  );
}
