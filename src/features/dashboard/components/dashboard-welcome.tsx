"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { useAuth } from "@/components/providers/auth-provider";
import {
  DASHBOARD_SECURITY_LABEL,
  dashboardNavForRole,
} from "../navigation";
import { DashboardPageHeader } from "./dashboard-page-header";

interface DashboardWelcomeProps {
  title: string;
  description: string;
}

/**
 * Honest overview shell shown until each role's modules are fully rendered.
 * It links only to real dashboard routes and never shows fabricated metrics.
 */
export function DashboardWelcome({
  title,
  description,
}: DashboardWelcomeProps) {
  const { user } = useAuth();
  if (!user) {
    return null;
  }
  const overviewHref = `/dashboard/${user.role}`;
  const modules = dashboardNavForRole(user.role).filter(
    (item) => item.href !== overviewHref,
  );

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow={`Welcome, ${user.name}`}
        title={title}
        description={description}
      />

      <section
        aria-labelledby="dashboard-modules-heading"
        className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6"
      >
        <h2
          id="dashboard-modules-heading"
          className="font-heading text-lg font-bold text-slate-900"
        >
          Open a module
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {modules.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="group flex h-full items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-emerald-200 hover:bg-emerald-50/50 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
                >
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">
                      {item.label}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
                      {item.description}
                    </span>
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="mt-1 ml-auto size-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
        {DASHBOARD_SECURITY_LABEL}
      </p>
    </div>
  );
}
