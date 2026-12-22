import Link from "next/link";
import { ArrowUpRight, HeartPulse, Info, LifeBuoy } from "lucide-react";

import { Logo } from "@/components/shared/logo";
import { ButtonLink } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { SocialLinks } from "./social-links";

export function Footer() {
  return (
    <footer className="border-t border-slate-200/70 bg-surface">
      <div className="container-page py-14 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <Logo />
            <p className="mt-5 font-heading text-base font-bold text-slate-800">
              {siteConfig.tagline}
            </p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
              {siteConfig.description}
            </p>
            <SocialLinks className="mt-6" />
          </div>

          <nav aria-label="Quick links" className="lg:col-span-2 lg:col-start-6">
            <h2 className="font-heading text-xs font-bold tracking-[0.16em] text-slate-900 uppercase">
              Quick links
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {siteConfig.footerQuickLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="rounded-md text-slate-600 transition-colors hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Platform" className="lg:col-span-2">
            <h2 className="font-heading text-xs font-bold tracking-[0.16em] text-slate-900 uppercase">
              Platform
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {siteConfig.footerPlatformLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex items-center gap-1 rounded-md text-slate-600 transition-colors hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
                  >
                    {item.label}
                    {item.href === siteConfig.aiRoute ? (
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-3.5 text-slate-500"
                      />
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <h2 className="font-heading text-xs font-bold tracking-[0.16em] text-slate-900 uppercase">
              Support
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              Questions about bookings, payments, or your account? Send a
              support ticket and the CareSync team will follow up securely.
            </p>
            <ButtonLink
              href="/contact"
              variant="outline"
              size="sm"
              className="mt-4 h-10 px-4"
            >
              <LifeBuoy aria-hidden="true" />
              Contact support
            </ButtonLink>
          </div>
        </div>

        <div className="mt-12 flex items-start gap-3 rounded-2xl border border-slate-200 bg-white/80 p-5 text-sm leading-relaxed text-slate-600">
          <Info
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-emerald-600"
          />
          <p>
            <span className="font-semibold text-slate-800">
              Health disclaimer:{" "}
            </span>
            {siteConfig.healthDisclaimer}
          </p>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-slate-200/80 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            © {siteConfig.copyrightYear} {siteConfig.name}. All rights
            reserved.
          </p>
          <p className="inline-flex items-center gap-1.5">
            <HeartPulse
              aria-hidden="true"
              className="size-3.5 text-emerald-600"
            />
            {siteConfig.tagline}
          </p>
        </div>
      </div>
    </footer>
  );
}
