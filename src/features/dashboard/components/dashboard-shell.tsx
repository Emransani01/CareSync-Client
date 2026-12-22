"use client";

import type { ReactNode } from "react";

import { useAuth } from "@/components/providers/auth-provider";
import { DashboardSidebar } from "./dashboard-sidebar";

/** Authenticated dashboard frame: responsive sidebar plus module content. */
export function DashboardShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user) {
    return null;
  }
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <DashboardSidebar role={user.role} name={user.name} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
