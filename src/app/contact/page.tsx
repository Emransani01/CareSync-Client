import type { Metadata } from "next";
import { LifeBuoy, MapPin, Siren } from "lucide-react";

import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { siteConfig } from "@/config/site";
import { ContactForm } from "@/features/contact/components/contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact CareSync support, read emergency guidance, and find our service-area map.",
};

export default function ContactPage() {
  const support = siteConfig.supportContact;
  const hasVerifiedSupportChannel =
    support.phone !== null || support.email !== null;

  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <section
          aria-labelledby="contact-heading"
          className="bg-surface py-14 lg:py-20"
        >
          <div className="container-page max-w-3xl">
            <p className="text-xs font-semibold tracking-[0.18em] text-emerald-700 uppercase">
              Contact
            </p>
            <h1
              id="contact-heading"
              className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl"
            >
              How can we help?
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              Send a support ticket for account, booking, payment, or clinical
              record questions. For medical emergencies, contact local
              emergency services immediately.
            </p>
          </div>
        </section>

        <section className="bg-white py-12 lg:py-16">
          <div className="container-page grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
            <ContactForm />

            <aside aria-label="Support and emergency information" className="space-y-4">
              <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <LifeBuoy aria-hidden="true" className="size-5" />
                </span>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-heading text-lg font-bold text-slate-900">
                    Support contacts
                  </h2>
                  <span
                    className={
                      hasVerifiedSupportChannel
                        ? "inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[0.65rem] font-semibold tracking-wide text-emerald-800 uppercase"
                        : "inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[0.65rem] font-semibold tracking-wide text-amber-800 uppercase"
                    }
                  >
                    {hasVerifiedSupportChannel
                      ? "Verified support channels"
                      : "Contact details pending verification"}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Support is handled through CareSync support tickets.{" "}
                  {hasVerifiedSupportChannel
                    ? "You can also use the verified contact channels listed below."
                    : "Verified public phone and email support details are not published yet, so the ticket form is the supported channel."}
                </p>
                <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <dt className="font-medium text-slate-500">
                      Support hotline
                    </dt>
                    <dd className="text-right font-medium text-slate-800">
                      {support.phone ?? "Pending verification"}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <dt className="font-medium text-slate-500">
                      Support email
                    </dt>
                    <dd className="text-right font-medium break-all text-slate-800">
                      {support.email ?? "Pending verification"}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <dt className="font-medium text-slate-500">
                      Support ticket
                    </dt>
                    <dd className="text-right font-medium text-emerald-700">
                      Available via the form above
                    </dd>
                  </div>
                </dl>
                <p className="mt-4 text-xs leading-relaxed text-slate-500">
                  Signed-in patients and operators can submit tickets. Admins
                  manage tickets separately.
                </p>
              </div>

              <div className="rounded-3xl border border-rose-200 bg-rose-50/80 p-5">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-white text-rose-600 ring-1 ring-rose-600/15">
                  <Siren aria-hidden="true" className="size-5" />
                </span>
                <h2 className="mt-4 font-heading text-lg font-bold text-rose-900">
                  Emergency information
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-rose-800">
                  CareSync is not an emergency service and does not provide
                  emergency care. If you or someone else is in immediate
                  danger or needs urgent medical attention, contact your local
                  emergency service or go to the nearest emergency facility
                  now. Do not wait for an online reply or a support ticket.
                </p>
              </div>

              <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <MapPin aria-hidden="true" className="size-5" />
                </span>
                <h2 className="mt-4 font-heading text-lg font-bold text-slate-900">
                  Service area
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  CareSync is built for patients and clinics in Bangladesh.
                  The map below illustrates the Dhaka service area; it is not
                  a CareSync office location.
                </p>
                <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
                  <iframe
                    title="Illustrative interactive map of Dhaka, Bangladesh"
                    src="https://www.openstreetmap.org/export/embed.html?bbox=90.32%2C23.68%2C90.48%2C23.86&layer=mapnik&marker=23.8103%2C90.4125"
                    className="h-64 w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Map data © OpenStreetMap contributors. Illustrative only.
                </p>
              </div>
            </aside>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
