import type { Metadata } from "next";

import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { DoctorProfile } from "@/features/doctors/components/doctor-profile";

export const metadata: Metadata = {
  title: "Specialist profile",
  description: "Verified CareSync specialist profile and booking links.",
};

export default async function DoctorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <DoctorProfile operatorId={id} />
      </main>
      <Footer />
    </>
  );
}
