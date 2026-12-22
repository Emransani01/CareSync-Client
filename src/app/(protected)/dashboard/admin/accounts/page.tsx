import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { AdminAccounts } from "@/features/dashboard/admin/accounts/admin-accounts";

export const metadata: Metadata = { title: "Account management" };

export default function AdminAccountsPage() {
  return (
    <RequireAuth allowedRoles={["admin"]}>
      <AdminAccounts />
    </RequireAuth>
  );
}
