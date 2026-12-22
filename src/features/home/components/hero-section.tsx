"use client";

import { motion, type Transition, type Variants } from "motion/react";
import { Search, Sparkles } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { heroTrustPoints } from "@/features/home/data/hero";
import { BookAppointmentButton } from "./book-appointment-button";
import { HeroSearch } from "./hero-search";
import { HeroVisual } from "./hero-visual";

const EASE: Transition["ease"] = [0.22, 1, 0.36, 1];

const container: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.08, delayChildren: 0.04 },
  },
};

const item: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: EASE },
  },
};

export function HeroSection() {
  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="relative isolate overflow-hidden bg-surface"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-linear-to-b from-sky-50 via-white to-white" />
        <div className="absolute inset-0 bg-grid-soft opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
        <div className="absolute top-10 -left-32 size-[28rem] rounded-full bg-emerald-200/35 blur-3xl" />
        <div className="absolute top-0 -right-24 size-[34rem] rounded-full bg-sky-200/45 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-teal-100/40 blur-3xl" />
      </div>

      <div className="container-page grid items-center gap-14 pt-12 pb-16 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:pt-20 lg:pb-24 xl:gap-16">
        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="flex flex-col items-start"
        >
          <motion.div variants={item}>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-600/15 bg-white/80 py-1.5 pr-4 pl-2 text-xs font-semibold text-emerald-800 shadow-soft backdrop-blur">
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-emerald-600 text-white">
                <Sparkles aria-hidden="true" className="size-3.5" />
              </span>
              Intelligent care, built around you
            </span>
          </motion.div>

          <motion.h1
            variants={item}
            id="hero-heading"
            className="mt-6 font-heading text-[2.6rem] leading-[1.06] font-extrabold tracking-tight text-slate-900 sm:text-6xl lg:text-[3.65rem] xl:text-[4.1rem]"
          >
            Next-Gen Telehealth.
            <span className="mt-1 block text-gradient-brand">
              Specialist Care Booking.
            </span>
          </motion.h1>

          <motion.p
            variants={item}
            className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg"
          >
            CareSync brings doctor discovery, appointment booking, secure
            payments, and telehealth together in one calm, connected platform —
            with{" "}
            <span className="font-semibold text-slate-800">CareSync AI</span>{" "}
            to help you find the right care at every step.
          </motion.p>

          <motion.div
            variants={item}
            className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center"
          >
            <BookAppointmentButton className="w-full sm:w-auto" />
            <ButtonLink
              href="/doctors"
              variant="outline"
              size="lg"
              className="w-full sm:w-auto"
            >
              <Search aria-hidden="true" />
              Find a Specialist
            </ButtonLink>
          </motion.div>

          <motion.div variants={item} className="mt-8 w-full">
            <HeroSearch />
          </motion.div>

          <motion.ul
            variants={item}
            aria-label="CareSync highlights"
            className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium text-slate-600"
          >
            {heroTrustPoints.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-2">
                <Icon
                  aria-hidden="true"
                  className="size-4 text-emerald-600"
                />
                {label}
              </li>
            ))}
          </motion.ul>
        </motion.div>

        <HeroVisual />
      </div>
    </section>
  );
}
