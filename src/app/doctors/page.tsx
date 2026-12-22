import type { Metadata } from "next";
import { Suspense } from "react";

import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { LoadingState } from "@/components/shared/loading-state";
import { DoctorCatalog } from "@/features/doctors/components/doctor-catalog";

export const metadata: Metadata = {
  title: "Find Specialists",
  description:
    "Search verified CareSync specialists by department, consultation fee, and location.",
};

export default function DoctorsPage() {
  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <section
          aria-labelledby="doctors-page-heading"
          className="bg-surface py-12 lg:py-16"
        >
          <div className="container-page">
            <p className="text-xs font-semibold tracking-[0.18em] text-emerald-700 uppercase">
              Find Specialists
            </p>
            <h1
              id="doctors-page-heading"
              className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl"
            >
              Find the right specialist for your care
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Search verified CareSync doctors by department, consultation fee,
              and location. Every listing comes from the live care directory.
            </p>
          </div>
        </section>
        <Suspense
          fallback={
            <div className="container-page py-10">
              <LoadingState label="Loading specialist search…" />
            </div>
          }
        >
          <DoctorCatalog />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
