import { ArrowRight } from "lucide-react";

import { Reveal } from "@/components/shared/reveal";
import { SectionHeading } from "@/components/shared/section-heading";
import { ButtonLink } from "@/components/ui/button";
import { journeySteps } from "../data/steps";
import { BookAppointmentButton } from "./book-appointment-button";

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="relative overflow-hidden bg-white py-20 lg:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[30rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-100/50 blur-3xl"
      />
      <div className="container-page">
        <SectionHeading
          id="how-it-works-heading"
          eyebrow="How It Works"
          title="From first search to consultation in four simple steps"
          description="CareSync is designed to take the uncertainty out of getting care. Here's how your journey will flow, from the moment you start looking to the day of your visit."
        />

        <div className="relative mt-12 lg:mt-16">
          <div
            aria-hidden="true"
            className="absolute top-11 right-[10%] left-[10%] hidden h-px bg-linear-to-r from-transparent via-emerald-300 to-transparent lg:block"
          />
          <ol className="relative grid gap-5 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {journeySteps.map((step, index) => {
              const Icon = step.icon;
              return (
                <Reveal
                  as="li"
                  key={step.id}
                  delay={index * 0.08}
                  className="h-full"
                >
                  <article className="flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-card lg:p-7">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-brand">
                        <Icon aria-hidden="true" className="size-6" />
                      </span>
                      <span
                        aria-hidden="true"
                        className="font-heading text-4xl leading-none font-extrabold text-emerald-600/15"
                      >
                        {String(step.step).padStart(2, "0")}
                      </span>
                    </div>
                    <p className="mt-6 text-[0.7rem] font-bold tracking-[0.18em] text-emerald-700 uppercase">
                      Step {step.step}
                    </p>
                    <h3 className="mt-2 font-heading text-lg font-bold text-slate-900">
                      {step.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                      {step.description}
                    </p>
                  </article>
                </Reveal>
              );
            })}
          </ol>
        </div>

        <Reveal
          delay={0.1}
          className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row"
        >
          <BookAppointmentButton className="w-full sm:w-auto" />
          <ButtonLink
            href="/doctors"
            variant="outline"
            size="lg"
            className="w-full sm:w-auto"
          >
            Browse specialists
            <ArrowRight aria-hidden="true" />
          </ButtonLink>
        </Reveal>
      </div>
    </section>
  );
}
