import { ArrowRight, Check, ShieldAlert, Sparkles } from "lucide-react";

import { Reveal } from "@/components/shared/reveal";
import { ButtonLink } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { aiCapabilities } from "../data/ai";
import { AiChatPreview } from "./ai-chat-preview";

export function AiSection() {
  return (
    <section
      id="ai-assistant"
      aria-labelledby="ai-heading"
      className="relative bg-white py-20 lg:py-28"
    >
      <div className="container-page">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2.5rem] bg-linear-to-br from-[#062a25] via-[#083a32] to-[#0b4a3e] px-6 py-12 text-white shadow-card sm:px-10 lg:px-16 lg:py-16">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <div className="absolute -top-20 -left-24 size-96 rounded-full bg-emerald-500/20 blur-3xl" />
              <div className="absolute -right-20 -bottom-20 size-96 rounded-full bg-teal-400/20 blur-3xl" />
              <div className="absolute top-1/2 right-1/4 size-64 rounded-full bg-sky-400/10 blur-3xl" />
              <div className="absolute inset-0 bg-grid-light opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
            </div>

            <div className="relative grid items-center gap-12 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-14">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[0.7rem] font-semibold tracking-[0.16em] text-emerald-100 uppercase backdrop-blur">
                  <Sparkles aria-hidden="true" className="size-3.5" />
                  CareSync AI
                </span>
                <h2
                  id="ai-heading"
                  className="mt-5 font-heading text-3xl font-extrabold tracking-tight text-balance sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]"
                >
                  Not sure which specialist to see?{" "}
                  <span className="text-emerald-300">
                    Start with CareSync AI.
                  </span>
                </h2>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-emerald-50/85 sm:text-[1.05rem]">
                  Share what you&apos;re experiencing in plain language.
                  CareSync AI offers initial guidance, recommends the most
                  relevant department, and helps you prepare for your
                  consultation — so you can take the next step with confidence.
                </p>

                <ul className="mt-7 space-y-3">
                  {aiCapabilities.map((capability) => (
                    <li
                      key={capability}
                      className="flex items-start gap-3 text-sm text-emerald-50/90"
                    >
                      <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-300/25">
                        <Check aria-hidden="true" className="size-3.5" />
                      </span>
                      {capability}
                    </li>
                  ))}
                </ul>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <ButtonLink
                    href={siteConfig.aiRoute}
                    variant="white"
                    size="lg"
                    className="w-full sm:w-auto"
                  >
                    Open CareSync AI
                    <ArrowRight aria-hidden="true" />
                  </ButtonLink>
                  <span className="text-xs leading-relaxed text-emerald-100/70">
                    Sign in as a patient to start a private conversation.
                  </span>
                </div>
              </div>

              <AiChatPreview />
            </div>

            <div className="relative mt-10 flex items-start gap-3 rounded-2xl border border-amber-200/25 bg-amber-50/10 px-4 py-4 text-sm leading-relaxed text-amber-50/90 backdrop-blur-sm sm:items-center lg:mt-12">
              <ShieldAlert
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-amber-300 sm:mt-0"
              />
              <p>
                <span className="font-semibold text-amber-100">
                  Medical safety notice:{" "}
                </span>
                {siteConfig.aiDisclaimer}
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
