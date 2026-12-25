"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useAuth } from "@/components/providers/auth-provider";
import { FullPageLoading } from "@/components/shared/loading-state";
import type { UserRole } from "@/lib/api/auth";
import { dashboardPathForRole, loginPathFor } from "@/lib/auth/roles";

interface RequireAuthProps {
  children: ReactNode;
  /** When provided, users with another role are redirected to their dashboard. */
  allowedRoles?: readonly UserRole[];
}

/**
 * Client-side route guard. The access token lives in memory, so protection
 * cannot rely on middleware reading a cookie; this component redirects after
 * session restoration resolves.
 */
export function RequireAuth({ children, allowedRoles }: RequireAuthProps) {
  const { status, user } = useAuth();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const router = useRouter();
  const rolesKey = allowedRoles?.join(",") ?? "";

  useEffect(() => {
    if (status === "unauthenticated") {
      const returnPath = queryString
        ? `${pathname}?${queryString}`
        : pathname;
      router.replace(loginPathFor(returnPath));
      return;
    }
    if (status === "authenticated" && user) {
      const allowed = rolesKey.length > 0 ? rolesKey.split(",") : null;
      if (allowed && !allowed.includes(user.role)) {
        router.replace(dashboardPathForRole(user.role));
      }
    }
  }, [status, user, rolesKey, router, pathname, queryString]);

  if (status === "loading") {
    return (
      <FullPageLoading
        label="Restoring your session…"
        description="Checking your secure sign-in state."
        className="py-24"
      />
    );
  }

  if (status !== "authenticated" || !user) {
    return (
      <FullPageLoading
        label="Redirecting to sign in…"
        className="py-24"
      />
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <FullPageLoading
        label="Redirecting to your dashboard…"
        className="py-24"
      />
    );
  }

  return <>{children}</>;
}
