import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { AdminAnalytics } from "@/features/dashboard/admin/analytics/admin-analytics";

export const metadata: Metadata = { title: "Platform analytics" };

export default function AdminAnalyticsPage() {
  return (
    <RequireAuth allowedRoles={["admin"]}>
      <AdminAnalytics />
    </RequireAuth>
  );
}
