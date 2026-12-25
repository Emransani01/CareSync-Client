import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { AdminDepartments } from "@/features/dashboard/admin/departments/admin-departments";

export const metadata: Metadata = { title: "Department management" };

export default function AdminDepartmentsPage() {
  return (
    <RequireAuth allowedRoles={["admin"]}>
      <AdminDepartments />
    </RequireAuth>
  );
}
