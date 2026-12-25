import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { AdminTransactions } from "@/features/dashboard/admin/transactions/admin-transactions";

export const metadata: Metadata = { title: "Transaction audit" };

export default function AdminTransactionsPage() {
  return (
    <RequireAuth allowedRoles={["admin"]}>
      <AdminTransactions />
    </RequireAuth>
  );
}
