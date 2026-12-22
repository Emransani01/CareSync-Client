import type { ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

import { Logo } from "@/components/shared/logo";
import { siteConfig } from "@/config/site";

const BENEFITS = [
  "Verified specialists and transparent schedules.",
  "Private clinical records, prescriptions, and notes.",
  "One account for patients, doctors, and clinic teams.",
] as const;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-surface">
      <header className="container-page flex h-18 items-center justify-between gap-4">
        <Logo />
        <Link
          href="/"
          className="rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-white hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
        >
          Back to home
        </Link>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="container-page flex flex-1 items-center justify-center py-8 outline-none sm:py-12"
      >
        <div className="grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
          <div className="w-full max-w-md justify-self-center lg:justify-self-end">
            {children}
          </div>

          <aside aria-label="Why CareSync" className="hidden lg:block">
            <div className="rounded-[2.5rem] bg-linear-to-br from-emerald-600 via-teal-600 to-cyan-700 p-8 text-white shadow-brand-lg">
              <p className="text-xs font-semibold tracking-[0.2em] text-emerald-100 uppercase">
                CareSync
              </p>
              <h2 className="mt-3 font-heading text-3xl font-extrabold tracking-tight">
                Care that stays in sync.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-emerald-50">
                Find the right specialist, keep your records together, and
                manage every consultation from one secure account.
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
            </div>
            <p className="mt-4 px-2 text-xs leading-relaxed text-slate-500">
              {siteConfig.healthDisclaimer}
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
