import { Info, Sparkles } from "lucide-react";

import { Reveal } from "@/components/shared/reveal";
import { SectionHeading } from "@/components/shared/section-heading";
import { demoTrustMetrics } from "../data/metrics";
import { TestimonialSlider } from "./testimonial-slider";

export function TrustSection() {
  return (
    <section
      id="trust"
      aria-labelledby="trust-heading"
      className="relative bg-white py-20 lg:py-28"
    >
      <div className="container-page">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2.25rem] bg-linear-to-br from-emerald-600 via-emerald-600 to-teal-700 px-6 py-10 text-white shadow-card sm:px-10 lg:px-14 lg:py-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-grid-light opacity-60 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_72%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-white/10 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-10 size-72 rounded-full bg-teal-300/20 blur-3xl"
            />

            <div className="relative max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-[0.7rem] font-semibold tracking-[0.16em] text-emerald-50 uppercase ring-1 ring-white/20">
                <Sparkles aria-hidden="true" className="size-3.5" />
                Demo values
              </span>
              <h2
                id="trust-heading"
                className="mt-4 font-heading text-3xl font-extrabold tracking-tight text-balance sm:text-4xl"
              >
                Trust is earned one appointment at a time
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-emerald-50/90 sm:text-base">
                These figures illustrate the experience CareSync is being built
                to deliver. They are sample values for this preview — not live
                platform statistics.
              </p>
            </div>

            <dl className="relative mt-10 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
              {demoTrustMetrics.map((metric) => {
                const Icon = metric.icon;
                return (
                  <div
                    key={metric.id}
                    className="border-l border-white/20 pl-4 sm:pl-5"
                  >
                    <dt className="flex items-center gap-2 text-xs font-medium text-emerald-50/85">
                      <Icon aria-hidden="true" className="size-4" />
                      {metric.label}
                    </dt>
                    <dd className="mt-2 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">
                      {metric.value}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </Reveal>

        <div className="mt-20 lg:mt-24">
          <SectionHeading
            eyebrow="Patient Voices"
            title="What the CareSync experience could feel like"
            description="Illustrative stories written for this preview to show how the platform is designed to support patients from first search to follow-up."
          />

          <p className="mx-auto mt-6 flex w-fit max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-center text-xs font-medium text-slate-500">
            <Info
              aria-hidden="true"
              className="size-3.5 shrink-0 text-amber-600"
            />
            Sample testimonials — fictional personas, not real patient reviews.
          </p>

          <TestimonialSlider />
        </div>
      </div>
    </section>
  );
}
