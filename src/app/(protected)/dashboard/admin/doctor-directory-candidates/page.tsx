import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/require-auth";
import { AdminDoctorDirectoryCandidates } from "@/features/dashboard/admin/doctor-directory-candidates";

export const metadata: Metadata = { title: "Imported candidate review" };

export default function DoctorDirectoryCandidatesPage() {
  return <RequireAuth allowedRoles={["admin"]}><AdminDoctorDirectoryCandidates /></RequireAuth>;
}
