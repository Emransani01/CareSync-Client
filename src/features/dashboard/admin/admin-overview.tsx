"use client";

import { ButtonLink } from "@/components/ui/button";
import { DashboardPageHeader } from "../components/dashboard-page-header";
import { AdminAnalytics } from "./analytics/admin-analytics";

/** Admin landing overview with live platform metrics and module shortcuts. */
export function AdminOverview() {
  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Admin platform"
        title="Platform overview"
        description="Revenue, accounts, active appointments, and the operational modules that keep CareSync running."
        actions={
          <ButtonLink href="/dashboard/admin/operators">
            Review applications
          </ButtonLink>
        }
      />
      <AdminAnalytics compact />
    </div>
  );
}
