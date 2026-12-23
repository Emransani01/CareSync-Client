"use client";

import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
  UsersRound,
} from "lucide-react";

import { Logo } from "@/components/shared/logo";
import { siteConfig } from "@/config/site";

const BENEFITS = [
  "Verified specialists and transparent schedules.",
  "Private clinical records, prescriptions, and notes.",
  "One account for patients, doctors, and clinic teams.",
] as const;

const REGISTRATION_FEATURES = [
  { icon: Stethoscope, label: BENEFITS[0] },
  { icon: ShieldCheck, label: BENEFITS[1] },
  { icon: UsersRound, label: BENEFITS[2] },
] as const;

const LOGIN_TRUST_POINTS = [
  {
    icon: Stethoscope,
    title: "Verified specialists",
    detail: "Admin-reviewed professional profiles",
  },
  {
    icon: ShieldCheck,
    title: "Private by design",
    detail: "Secure sessions and protected records",
  },
] as const;

/**
 * Registration brand showcase. It is a full, light mint/emerald panel rather
 * than a saturated card so it reads as part of the page, balances the
 * registration form, and keeps the disclaimer anchored at the bottom.
 */
function BenefitsPanel() {
  return (
    <div className="relative flex flex-col overflow-hidden rounded-[2rem] border border-emerald-900/10 bg-linear-to-br from-emerald-50 via-teal-50 to-white p-7 shadow-[0_30px_70px_-50px_rgba(6,78,59,0.55)] xl:p-9">
      {/* Decorative background: soft glows, dot grid, rings, and a faint ECG line. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-28 -right-24 size-80 rounded-full bg-emerald-200/50 blur-3xl" />
        <div className="absolute -bottom-32 -left-24 size-80 rounded-full bg-teal-200/50 blur-3xl" />
        <div className="absolute inset-0 [background-image:radial-gradient(circle_at_1px_1px,rgba(6,95,70,0.10)_1px,transparent_0)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
        <div className="absolute top-14 -right-12 size-48 rounded-full border border-emerald-900/10" />
        <div className="absolute top-20 right-0 size-32 rounded-full border border-emerald-900/10" />
        <HeartPulse
          className="absolute -right-8 -bottom-8 size-52 text-emerald-900/[0.04]"
          strokeWidth={1}
        />
        <svg
          viewBox="0 0 320 60"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-x-0 top-[52%] h-14 w-full text-emerald-600/10"
        >
          <path
            d="M0 40h96l10-18 8 30 10-24 7 12h189"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="relative flex flex-1 flex-col">
        <Logo />

        <div className="mt-10 xl:mt-12">
          <h2 className="font-heading text-3xl font-extrabold tracking-tight text-balance text-emerald-950 xl:text-[2.15rem] xl:leading-[1.15]">
            Care that stays in sync.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-emerald-900/80 sm:text-[15px]">
            Find the right specialist, keep your records together, and manage
            every consultation from one secure account.
          </p>
        </div>

        <ul className="mt-8 divide-y divide-emerald-900/10 border-y border-emerald-900/10">
          {REGISTRATION_FEATURES.map((feature) => (
            <li
              key={feature.label}
              className="flex items-start gap-4 py-4 xl:py-[1.15rem]"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-emerald-700 ring-1 ring-emerald-900/10">
                <feature.icon
                  aria-hidden="true"
                  className="size-5"
                  strokeWidth={1.8}
                />
              </span>
              <p className="pt-2 text-sm leading-relaxed font-medium text-emerald-950/85">
                {feature.label}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-8">
          <div className="border-t border-emerald-900/10 pt-5">
            <p className="text-[11px] leading-relaxed text-emerald-900/80">
              {siteConfig.healthDisclaimer}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function SignInPanel() {
  return (
    <div className="rounded-[2.5rem] bg-linear-to-br from-emerald-600 via-teal-600 to-cyan-700 p-8 text-white shadow-brand-lg">
      <p className="text-xs font-semibold tracking-[0.2em] text-emerald-100 uppercase">
        Welcome back
      </p>
      <h2 className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-balance">
        Your care, exactly where you left it.
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-emerald-50">
        Sign in to pick up appointments, consultations, prescriptions, and your
        care history in one secure place.
      </p>
      <ul className="mt-6 space-y-3 text-sm font-medium">
        {BENEFITS.map((benefit) => (
          <li key={benefit} className="flex items-start gap-2.5">
            <CheckCircle2
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-emerald-200"
            />
            {benefit}
          </li>
        ))}
      </ul>
      <dl className="mt-7 grid grid-cols-2 gap-3 border-t border-white/20 pt-6">
        {LOGIN_TRUST_POINTS.map((point) => (
          <div key={point.title}>
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-emerald-100">
              <point.icon aria-hidden="true" className="size-3.5" />
              {point.title}
            </dt>
            <dd className="mt-1 text-xs leading-relaxed text-emerald-50/90">
              {point.detail}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Brand/trust panel for the auth shell. The Sign In route keeps its focused
 * welcome-back variant untouched; registration routes get the brand showcase.
 */
export function AuthAside() {
  const pathname = usePathname();
  const isSignIn = pathname === "/login";

  if (isSignIn) {
    return (
      <aside aria-label="Why CareSync" className="hidden lg:block">
        <SignInPanel />
        <p className="mt-4 px-2 text-xs leading-relaxed text-slate-500">
          {siteConfig.healthDisclaimer}
        </p>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Why CareSync"
      className="hidden lg:block lg:sticky lg:top-8 lg:self-start"
    >
      <BenefitsPanel />
    </aside>
  );
}
