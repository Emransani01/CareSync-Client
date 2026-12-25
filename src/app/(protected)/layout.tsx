import { Suspense, type ReactNode } from "react";

import { RequireAuth } from "@/components/auth/require-auth";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { FullPageLoading } from "@/components/shared/loading-state";

export default function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <div className="container-page py-10 sm:py-14">
          <Suspense
            fallback={
              <FullPageLoading
                label="Restoring your session…"
                className="py-24"
              />
            }
          >
            <RequireAuth>{children}</RequireAuth>
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
