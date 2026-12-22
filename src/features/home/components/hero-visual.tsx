"use client";

import Image from "next/image";
import { motion, type Transition } from "motion/react";
import {
  ArrowRight,
  CalendarCheck,
  Sparkles,
  Video,
} from "lucide-react";

const EASE: Transition["ease"] = [0.22, 1, 0.36, 1];

/**
 * Hero imagery with clearly-labelled "Illustrative preview" concept cards.
 * The floating cards are static UI mock-ups, not live platform data.
 */
export function HeroVisual() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.7, delay: 0.15, ease: EASE }}
      className="relative mx-auto w-full max-w-[30rem] lg:max-w-[34rem]"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="absolute top-8 right-0 h-[86%] w-[84%] rounded-[2.75rem] bg-linear-to-br from-emerald-200/80 via-teal-100/70 to-sky-200/80" />
        <div className="absolute -bottom-4 -left-2 size-44 rounded-full bg-emerald-300/30 blur-2xl" />
        <div className="absolute top-1/2 -right-4 h-40 w-28 bg-dots-soft opacity-70" />
      </div>

      <div className="relative ml-auto aspect-[4/5] w-[84%] overflow-hidden rounded-[2.5rem] border-[6px] border-white bg-sky-50 shadow-card sm:mr-2">
        <Image
          src="/images/hero-doctor.webp"
          alt="Illustrative stock photo of a smiling doctor wearing a white coat and stethoscope"
          fill
          preload
          sizes="(min-width: 1024px) 34vw, (min-width: 640px) 56vw, 78vw"
          className="object-cover object-[50%_30%]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-t from-slate-950/30 via-transparent to-transparent"
        />
        <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[0.65rem] font-semibold tracking-[0.12em] text-slate-600 uppercase shadow-soft backdrop-blur">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
          Illustrative preview
        </span>
      </div>

      <div className="absolute top-8 -left-1 flex animate-float items-center gap-3 rounded-2xl border border-white/80 bg-white/95 px-3.5 py-3 shadow-card backdrop-blur sm:top-12 sm:-left-2 sm:px-4">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-brand">
          <CalendarCheck aria-hidden="true" className="size-5" />
        </span>
        <div>
          <p className="text-[0.7rem] font-medium text-slate-500">
            Appointment confirmed
          </p>
          <p className="text-sm font-bold text-slate-900">Today · 4:30 PM</p>
        </div>
      </div>

      <div className="absolute -right-1 bottom-24 w-[13rem] animate-float-delayed rounded-2xl border border-white/80 bg-white/95 p-3.5 shadow-card backdrop-blur sm:-right-2 sm:bottom-28 sm:w-[14.5rem] sm:p-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-600/10">
            <Sparkles aria-hidden="true" className="size-4" />
          </span>
          <p className="text-xs font-bold text-slate-900">CareSync AI</p>
          <span className="ml-auto rounded-full bg-amber-50 px-2 py-0.5 text-[0.6rem] font-semibold tracking-wide text-amber-700 uppercase ring-1 ring-amber-600/15">
            Preview
          </span>
        </div>
        <p className="mt-3 text-[0.7rem] font-medium text-slate-500">
          Suggested department
        </p>
        <p className="mt-0.5 flex items-center justify-between text-sm font-bold text-slate-900">
          Cardiology
          <span className="inline-flex size-6 items-center justify-center rounded-full bg-emerald-600 text-white">
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </span>
        </p>
      </div>

      <div className="absolute bottom-6 -left-1 hidden animate-float items-center gap-2.5 rounded-2xl border border-white/80 bg-white/95 px-3.5 py-3 shadow-card backdrop-blur sm:flex">
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-600/10">
          <Video aria-hidden="true" className="size-4" />
        </span>
        <div>
          <p className="text-[0.7rem] font-medium text-slate-500">
            Consultation
          </p>
          <p className="text-xs font-bold text-slate-900">
            Video or in-person
          </p>
        </div>
      </div>
    </motion.div>
  );
}
