import type { Metadata } from "next";
import { ArrowRight, Clock3 } from "lucide-react";

import { Logo } from "@/components/shared/logo";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not available yet",
  description:
    "This CareSync page isn't available yet. Return to the homepage to explore what's live today.",
};

export default function NotFound() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-linear-to-b from-sky-50 via-white to-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="absolute inset-0 bg-grid-soft opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="absolute -top-24 -right-24 size-[28rem] rounded-full bg-sky-200/45 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 size-[26rem] rounded-full bg-emerald-200/40 blur-3xl" />
      </div>

      <div className="container-page flex h-18 shrink-0 items-center">
        <Logo />
      </div>

      <main
        id="main-content"
        className="container-page flex flex-1 items-center justify-center py-12 sm:py-16"
      >
        <div className="w-full max-w-2xl rounded-[2.5rem] border border-slate-200/80 bg-white/90 p-8 text-center shadow-card backdrop-blur sm:p-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-600/15 bg-emerald-50 px-3.5 py-1.5 text-[0.7rem] font-semibold tracking-[0.16em] text-emerald-700 uppercase">
            <Clock3 aria-hidden="true" className="size-3.5" />
            Coming soon
          </span>
          <p
            aria-hidden="true"
            className="mt-8 font-heading text-7xl leading-none font-extrabold tracking-tight text-gradient-brand sm:text-8xl"
          >
            404
          </p>
          <h1 className="mt-5 font-heading text-3xl font-extrabold tracking-tight text-balance text-slate-900 sm:text-4xl">
            This page isn&apos;t available yet
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-pretty text-slate-600">
            The page you&apos;re looking for hasn&apos;t been built yet, or the
            address may have changed. Features like CareSync AI are on the way —
            today you can explore the CareSync homepage preview.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <ButtonLink href="/" size="lg" className="w-full sm:w-auto">
              Back to homepage
              <ArrowRight aria-hidden="true" />
            </ButtonLink>
            <ButtonLink
              href="/#doctors"
              variant="outline"
              size="lg"
              className="w-full sm:w-auto"
            >
              Explore specialists
            </ButtonLink>
          </div>

          <p className="mt-8 border-t border-slate-100 pt-6 text-xs leading-relaxed text-slate-500">
            CareSync is a healthcare technology platform, not a medical
            provider. In an emergency, contact your local emergency services
            immediately.
          </p>
        </div>
      </main>
    </div>
  );
}
