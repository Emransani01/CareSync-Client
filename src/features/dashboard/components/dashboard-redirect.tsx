"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@/components/providers/auth-provider";
import { LoadingState } from "@/components/shared/loading-state";
import { dashboardPathForRole } from "@/lib/auth/roles";

/** Sends an authenticated user from `/dashboard` to their role dashboard. */
export function DashboardRedirect() {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user) {
      router.replace(dashboardPathForRole(user.role));
    }
  }, [user, router]);

  return <LoadingState label="Opening your dashboard…" className="py-24" />;
}
