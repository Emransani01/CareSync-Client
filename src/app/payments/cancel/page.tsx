import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageLoading } from "@/components/shared/loading-state";
import { PaymentResult } from "@/features/payments/payment-result";

export const metadata: Metadata = {
  title: "Payment cancelled",
  robots: { index: false, follow: false },
};

export default function PaymentCancelPage() {
  return (
    <Suspense fallback={<FullPageLoading label="Loading payment result…" />}>
      <PaymentResult kind="cancel" />
    </Suspense>
  );
}
