import {
  BarChart3,
  Building2,
  CalendarClock,
  CalendarDays,
  CreditCard,
  Hospital,
  LayoutDashboard,
  ReceiptText,
  ShieldCheck,
  Stethoscope,
  UserCog,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import type { UserRole } from "@/lib/api/auth";

export const DASHBOARD_ROLES = ["patient", "operator", "admin"] as const;
export type DashboardRole = (typeof DASHBOARD_ROLES)[number];

export interface DashboardNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
}

const PATIENT_NAV: readonly DashboardNavItem[] = [
  {
    label: "Overview",
    href: "/dashboard/patient",
    icon: LayoutDashboard,
    description: "Care summary and next steps",
  },
  {
    label: "Appointments",
    href: "/dashboard/patient/appointments",
    icon: CalendarDays,
    description: "Upcoming, completed, and cancelled visits",
  },
  {
    label: "Payments",
    href: "/dashboard/patient/payments",
    icon: CreditCard,
    description: "Payment history and receipts",
  },
];

const OPERATOR_NAV: readonly DashboardNavItem[] = [
  {
    label: "Overview",
    href: "/dashboard/operator",
    icon: LayoutDashboard,
    description: "Today's queue and schedule summary",
  },
  {
    label: "Schedule",
    href: "/dashboard/operator/schedule",
    icon: CalendarClock,
    description: "Availability windows and consultation slots",
  },
  {
    label: "My clinics",
    href: "/dashboard/operator/clinics",
    icon: Building2,
    description: "Clinic affiliations and visibility",
  },
  {
    label: "Patient queue",
    href: "/dashboard/operator/queue",
    icon: UsersRound,
    description: "Attendance, progress, and consultation records",
  },
  {
    label: "Analytics",
    href: "/dashboard/operator/analytics",
    icon: BarChart3,
    description: "Appointments, revenue, and ratings",
  },
];

const ADMIN_NAV: readonly DashboardNavItem[] = [
  {
    label: "Overview",
    href: "/dashboard/admin",
    icon: LayoutDashboard,
    description: "Platform health and recent activity",
  },
  {
    label: "Doctor management",
    href: "/dashboard/admin/operators",
    icon: Stethoscope,
    description: "Applications, verification, and account status",
  },
  {
    label: "Directory import",
    href: "/dashboard/admin/doctor-directory-import",
    icon: Stethoscope,
    description: "Validate and import authorized directory data",
  },
  {
    label: "Departments",
    href: "/dashboard/admin/departments",
    icon: Building2,
    description: "Platform categories and availability",
  },
  {
    label: "Clinics",
    href: "/dashboard/admin/clinics",
    icon: Hospital,
    description: "Clinic directory, locations, and verification",
  },
  {
    label: "Accounts",
    href: "/dashboard/admin/accounts",
    icon: UserCog,
    description: "Users, roles, and suspensions",
  },
  {
    label: "Appointments",
    href: "/dashboard/admin/appointments",
    icon: CalendarDays,
    description: "All appointments, statuses, and filters",
  },
  {
    label: "Transactions",
    href: "/dashboard/admin/transactions",
    icon: ReceiptText,
    description: "Payment audit and filters",
  },
  {
    label: "Analytics",
    href: "/dashboard/admin/analytics",
    icon: BarChart3,
    description: "Revenue, users, and top specialties",
  },
];

const NAV_BY_ROLE: Record<DashboardRole, readonly DashboardNavItem[]> = {
  patient: PATIENT_NAV,
  operator: OPERATOR_NAV,
  admin: ADMIN_NAV,
};

export function dashboardNavForRole(
  role: UserRole,
): readonly DashboardNavItem[] {
  return NAV_BY_ROLE[role as DashboardRole] ?? [];
}

export function dashboardSectionForRole(role: UserRole): DashboardRole {
  return role as DashboardRole;
}

/** Extracts the role segment from `/dashboard/<role>/...`, if present. */
export function dashboardRoleFromPath(pathname: string): DashboardRole | null {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] !== "dashboard") {
    return null;
  }
  const candidate = segments[1];
  return (DASHBOARD_ROLES as readonly string[]).includes(candidate ?? "")
    ? (candidate as DashboardRole)
    : null;
}

/**
 * Strict role isolation: each dashboard section is accessible only to the
 * matching role. Non-dashboard paths are not restricted by this helper.
 */
export function canAccessDashboardPath(
  role: UserRole,
  pathname: string,
): boolean {
  const required = dashboardRoleFromPath(pathname);
  return required === null || required === role;
}

export function isDashboardNavItemActive(
  pathname: string,
  href: string,
): boolean {
  // Overview items are exact matches; module items own their subroutes.
  if (DASHBOARD_ROLES.some((role) => href === `/dashboard/${role}`)) {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export const DASHBOARD_SECURITY_LABEL =
  "Dashboard access is enforced by your authenticated role.";

export const DASHBOARD_VERIFICATION_ICON = ShieldCheck;
