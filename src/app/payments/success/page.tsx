import type { Metadata } from "next";
import { Suspense } from "react";

import { FullPageLoading } from "@/components/shared/loading-state";
import { PaymentResult } from "@/features/payments/payment-result";

export const metadata: Metadata = {
  title: "Payment result",
  robots: { index: false, follow: false },
};

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<FullPageLoading label="Loading payment result…" />}>
      <PaymentResult kind="success" />
    </Suspense>
  );
}
