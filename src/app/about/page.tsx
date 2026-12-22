import type { Metadata } from "next";
import {
  BadgeCheck,
  Compass,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Siren,
  Stethoscope,
  Target,
  Users,
} from "lucide-react";

import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { ButtonLink } from "@/components/ui/button";
import { NetworkClinics } from "@/features/about/components/network-clinics";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "CareSync's vision, mission, advisory roles, network clinics, and clinical standards.",
};

const ADVISORY_ROLES = [
  {
    title: "Cardiology advisory",
    description:
      "Reviews cardiac triage language, urgency guidance, and specialist-routing accuracy.",
    icon: HeartHandshake,
  },
  {
    title: "Primary care advisory",
    description:
      "Reviews general-medicine guidance, patient safety, and referral appropriateness.",
    icon: Stethoscope,
  },
  {
    title: "Patient safety and ethics advisory",
    description:
      "Reviews privacy, consent, emergency escalation, and responsible AI behavior.",
    icon: ShieldCheck,
  },
  {
    title: "Digital health engineering advisory",
    description:
      "Reviews secure data handling, access control, and clinical-system reliability.",
    icon: Lock,
  },
] as const;

const CLINICAL_STANDARDS = [
  {
    title: "Verified specialists only",
    description:
      "Public discovery lists only verified, active specialists and verified clinics.",
    icon: BadgeCheck,
  },
  {
    title: "Server-verified payments",
    description:
      "Appointments are confirmed only after a signed payment webhook is verified by the Server; browser success claims are never trusted.",
    icon: ShieldCheck,
  },
  {
    title: "Private clinical records",
    description:
      "Records are scoped to the patient and to operators with a treatment relationship; admins have no implicit clinical access.",
    icon: Lock,
  },
  {
    title: "AI that assists, never replaces",
    description:
      "CareSync AI gives general triage information and department suggestions. It never diagnoses or prescribes, and always recommends professional care.",
    icon: Stethoscope,
  },
  {
    title: "Emergency-first guidance",
    description:
      "Emergency symptoms are routed to immediate local emergency care before any online reply.",
    icon: Siren,
  },
  {
    title: "Auditable sensitive actions",
    description:
      "Verification decisions, record access, downloads, and payment state changes are written to an append-only audit trail.",
    icon: Users,
  },
] as const;

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <section
          aria-labelledby="about-heading"
          className="relative overflow-hidden bg-surface py-14 lg:py-20"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-dots-soft opacity-25 [mask-image:linear-gradient(to_bottom,black,transparent_60%)]"
          />
          <div className="container-page relative max-w-3xl">
            <p className="text-xs font-semibold tracking-[0.18em] text-emerald-700 uppercase">
              About CareSync
            </p>
            <h1
              id="about-heading"
              className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-slate-900 text-balance sm:text-5xl"
            >
              Healthcare coordination that keeps patients and specialists in
              sync
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              CareSync is a telehealth and specialist-booking platform for
              Bangladesh. We bring verified doctors, clear schedules, secure
              clinical records, and payments into one coherent experience
              while keeping licensed clinicians in charge of care.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink href="/doctors">Find a specialist</ButtonLink>
              <ButtonLink href="/contact" variant="outline">
                Contact us
              </ButtonLink>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="vision-mission-heading"
          className="bg-white py-14 lg:py-20"
        >
          <div className="container-page">
            <h2 id="vision-mission-heading" className="sr-only">
              Vision and mission
            </h2>
            <div className="grid gap-5 md:grid-cols-2">
              <article className="rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-soft sm:p-8">
                <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
                  <Compass aria-hidden="true" className="size-6" />
                </span>
                <h3 className="mt-5 font-heading text-xl font-bold text-slate-900">
                  Our vision
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                  A Bangladesh where trusted specialist care is easy to find,
                  clearly priced, and coordinated around the patient rather
                  than the paperwork.
                </p>
              </article>
              <article className="rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-soft sm:p-8">
                <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-700 ring-1 ring-sky-600/10">
                  <Target aria-hidden="true" className="size-6" />
                </span>
                <h3 className="mt-5 font-heading text-xl font-bold text-slate-900">
                  Our mission
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                  Connect patients with verified specialists through honest
                  search, dependable scheduling, secure records, and transparent
                  payments — without ever pretending technology can replace a
                  clinician.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="advisory-heading"
          className="bg-surface py-14 lg:py-20"
        >
          <div className="container-page">
            <p className="text-xs font-semibold tracking-[0.18em] text-emerald-700 uppercase">
              Healthcare advisory
            </p>
            <h2
              id="advisory-heading"
              className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-slate-900"
            >
              Clinical oversight by role
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              CareSync&apos;s product and safety decisions are reviewed across
              clinical disciplines. Named advisors are published only after
              verification and consent.
            </p>
            <p className="mt-4 inline-flex rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800">
              Illustrative advisory roles — not named individuals.
            </p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {ADVISORY_ROLES.map((role) => (
                <li
                  key={role.title}
                  className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
                >
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <role.icon aria-hidden="true" className="size-5" />
                  </span>
                  <h3 className="mt-4 font-heading text-base font-bold text-slate-900">
                    {role.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {role.description}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          aria-labelledby="network-clinics-heading"
          className="bg-white py-14 lg:py-20"
        >
          <div className="container-page">
            <p className="text-xs font-semibold tracking-[0.18em] text-emerald-700 uppercase">
              Partner medical centers
            </p>
            <h2
              id="network-clinics-heading"
              className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-slate-900"
            >
              Verified clinics in the CareSync network
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              These are real verified clinic records from the CareSync
              directory, not invented partner names. Clinic partnerships and
              public visibility are managed by CareSync administrators.
            </p>
            <div className="mt-8">
              <NetworkClinics />
            </div>
          </div>
        </section>

        <section
          aria-labelledby="standards-heading"
          className="bg-surface py-14 lg:py-20"
        >
          <div className="container-page">
            <p className="text-xs font-semibold tracking-[0.18em] text-emerald-700 uppercase">
              Core clinical standards
            </p>
            <h2
              id="standards-heading"
              className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-slate-900"
            >
              How we protect care quality
            </h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {CLINICAL_STANDARDS.map((standard) => (
                <li
                  key={standard.title}
                  className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
                >
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <standard.icon aria-hidden="true" className="size-5" />
                  </span>
                  <h3 className="mt-4 font-heading text-base font-bold text-slate-900">
                    {standard.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {standard.description}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
