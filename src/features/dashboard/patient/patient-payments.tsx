"use client";

import { useCallback, useState } from "react";

import { AsyncSection } from "@/components/shared/async-section";
import { ListSkeleton } from "@/components/shared/loading-skeletons";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../components/dashboard-page-header";
import { DashboardPagination } from "../components/dashboard-pagination";
import { loadPatientPaymentHistoryPage } from "./patient-data";
import { PatientPaymentCard } from "./payment-card";

const PAGE_SIZE = 10;

/**
 * Server-paginated payment history for the authenticated patient. Each page is
 * loaded from `GET /api/v1/payments/me`; receipts are generated from verified
 * payment and appointment data.
 */
export function PatientPayments() {
  const authorized = useAuthorizedRequest();
  const [page, setPage] = useState(1);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        loadPatientPaymentHistoryPage(page, PAGE_SIZE, token, signal),
      ),
    [authorized, page],
  );
  const resource = useApiResource(loader);
  const history = resource.data;

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Patient care"
        title="Payment history"
        description="Every consultation payment recorded for your appointments, with gateway references and downloadable receipts."
      />

      <AsyncSection
        status={resource.status}
        error={resource.error}
        isEmpty={history?.items.length === 0}
        loadingLabel="Loading your payments…"
        errorTitle="Payment history could not be loaded"
        emptyTitle="No payments yet"
        emptyDescription="Payments appear here after you pay for a consultation."
        onRetry={resource.reload}
        skeleton={<ListSkeleton label="Loading your payments…" count={3} />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Updating payment history…"
      >
        {history ? (
          <>
            <ul className="grid gap-4">
              {history.items.map((entry) => (
                <li key={entry.payment.id}>
                  <PatientPaymentCard entry={entry} />
                </li>
              ))}
            </ul>
            <DashboardPagination
              page={history.pagination.page}
              totalPages={history.pagination.totalPages}
              totalItems={history.pagination.totalItems}
              hasNextPage={history.pagination.hasNextPage}
              hasPreviousPage={history.pagination.hasPreviousPage}
              onChange={setPage}
              label="Payment history pages"
              loading={resource.isRefreshing}
            />
          </>
        ) : null}
      </AsyncSection>
    </div>
  );
}
