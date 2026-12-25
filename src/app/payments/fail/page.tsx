import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { FullPageLoading } from "@/components/shared/loading-state";
import { PaymentResult } from "@/features/payments/payment-result";

export const metadata: Metadata = {
  title: "Payment failed",
  robots: { index: false, follow: false },
};

export default function PaymentFailPage() {
  return (
    <>
      <Suspense fallback={<FullPageLoading label="Loading payment result…" />}>
        <PaymentResult kind="fail" />
      </Suspense>
      <p className="mt-4 text-center text-xs text-slate-500">
        Completed the payment after all?{" "}
        <Link
          href="/payments/success"
          className="font-semibold text-emerald-700 underline-offset-4 hover:underline"
        >
          Check the success page
        </Link>
      </p>
    </>
  );
}
