import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/require-auth";
import { AdminDoctorDirectoryImport } from "@/features/dashboard/admin/doctor-directory-import";

export const metadata: Metadata = { title: "Doctor directory import" };

export default function DoctorDirectoryImportPage() {
  return <RequireAuth allowedRoles={["admin"]}><AdminDoctorDirectoryImport /></RequireAuth>;
}
