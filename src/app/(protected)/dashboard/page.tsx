import type { Metadata } from "next";

import { DashboardRedirect } from "@/features/dashboard/components/dashboard-redirect";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardIndexPage() {
  return <DashboardRedirect />;
}
