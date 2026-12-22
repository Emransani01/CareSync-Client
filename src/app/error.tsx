"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Home } from "lucide-react";

import { Logo } from "@/components/shared/logo";
import { ErrorState } from "@/components/shared/error-state";
import { ButtonLink } from "@/components/ui/button";

interface ErrorPageProps {
  error: unknown;
  retry: () => void;
}

export default function ErrorPage({ error, retry }: ErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col bg-linear-to-b from-sky-50 via-white to-white">
      <div className="container-page flex h-18 shrink-0 items-center">
        <Logo />
      </div>
      <main
        id="main-content"
        className="container-page flex flex-1 items-center justify-center py-12"
      >
        <ErrorState
          className="w-full max-w-xl"
          title="Something went wrong"
          description="We couldn't load this page right now. This is usually temporary — try again, or head back to the homepage while we sort it out."
          onRetry={() => retry()}
          action={
            <ButtonLink href="/" variant="outline" size="lg">
              <Home aria-hidden="true" />
              Back to home
            </ButtonLink>
          }
        />
      </main>
      <div className="container-page shrink-0 pb-8 text-center text-xs text-slate-500">
        Need urgent medical help? Contact your local emergency services — this
        website cannot provide emergency care.{" "}
        <Link
          href="/"
          className="font-medium text-emerald-700 underline-offset-4 hover:underline"
        >
          Return to CareSync
        </Link>
      </div>
    </div>
  );
}
