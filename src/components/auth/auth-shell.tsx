"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { AuthAside } from "@/components/auth/auth-aside";
import { Logo } from "@/components/shared/logo";

const SIGN_IN_ILLUSTRATION =
  "/images/wide_clean_flat_vector_illustration_on_a_light_mi.png";

function SignInShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-1 flex-col bg-white lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      {/* Brand + illustration panel: desktop only. */}
      <aside
        aria-label="CareSync"
        className="relative hidden overflow-hidden bg-linear-to-br from-emerald-50 via-teal-50 to-white p-10 lg:flex lg:flex-col xl:p-14"
      >
        <Logo />
        <div className="flex flex-1 items-center justify-center py-8">
          <Image
            src={SIGN_IN_ILLUSTRATION}
            alt=""
            width={1536}
            height={1024}
            sizes="(min-width: 1280px) 620px, 45vw"
            className="h-auto w-full max-w-[620px] object-contain"
          />
        </div>
        <p className="max-w-md text-sm leading-relaxed text-emerald-900/70">
          Care that stays in sync - verified specialists, private records, and
          one secure account for patients and doctors.
        </p>
      </aside>

      {/* Form panel: white, centered. */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-svh flex-1 flex-col bg-white outline-none"
      >
        <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <div className="lg:hidden">
            <Logo />
          </div>
          <Link
            href="/"
            className="ml-auto rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
          >
            Back to home
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 pb-10 sm:px-8 lg:px-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </main>
    </div>
  );
}

function RegistrationShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-surface">
      <header className="container-page flex h-18 items-center justify-between gap-4 lg:h-16">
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
        className="container-page flex flex-1 items-center justify-center py-8 outline-none sm:py-12 lg:py-2"
      >
        <div className="grid w-full max-w-5xl items-center gap-10 lg:grid-cols-2">
          {/* Branding showcase: left column on desktop; hidden on mobile. */}
          <AuthAside />

          <div className="w-full max-w-md justify-self-center">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

/**
 * Route-aware auth shell. Sign In gets the approved split-screen layout;
 * registration pages keep their existing shell and brand aside unchanged.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return pathname === "/login" ? (
    <SignInShell>{children}</SignInShell>
  ) : (
    <RegistrationShell>{children}</RegistrationShell>
  );
}
