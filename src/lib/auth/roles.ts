import type { UserRole } from "@/lib/api/auth";
import { USER_ROLES } from "@/lib/api/auth";

export const DASHBOARD_PATH_BY_ROLE: Record<UserRole, string> = {
  admin: "/dashboard/admin",
  operator: "/dashboard/operator",
  patient: "/dashboard/patient",
};

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: "Admin",
  operator: "Doctor / Operator",
  patient: "Patient",
};

export const APPOINTMENTS_PATH_BY_ROLE: Record<UserRole, string> = {
  patient: "/dashboard/patient/appointments",
  operator: "/dashboard/operator/queue",
  admin: "/dashboard/admin/transactions",
};

export function appointmentsPathForRole(role: UserRole): string {
  return APPOINTMENTS_PATH_BY_ROLE[role];
}

export function dashboardPathForRole(role: UserRole): string {
  return DASHBOARD_PATH_BY_ROLE[role];
}

export function roleLabel(role: UserRole): string {
  return ROLE_LABEL[role];
}

export function isUserRole(value: string): value is UserRole {
  return (USER_ROLES as readonly string[]).includes(value);
}

/**
 * Accepts only same-origin absolute paths for post-login redirects. Rejects
 * protocol-relative and backslash tricks so a crafted `next` value cannot
 * navigate off-site.
 */
export function safeNextPath(
  value: string | null | undefined,
): string | null {
  if (!value || !value.startsWith("/")) {
    return null;
  }
  if (value.startsWith("//") || value.startsWith("/\\")) {
    return null;
  }
  return value;
}

export function loginPathFor(nextPath: string): string {
  return `/login?next=${encodeURIComponent(nextPath)}`;
}

/**
 * Adds a validated `next` destination to an internal auth route. Unsafe
 * values are dropped rather than embedded in the URL.
 */
export function withNextPath(
  path: string,
  nextPath: string | null | undefined,
): string {
  const safeNext = safeNextPath(nextPath);
  return safeNext ? `${path}?next=${encodeURIComponent(safeNext)}` : path;
}
