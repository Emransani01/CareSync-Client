"use client";

import { useCallback } from "react";

import { AsyncSection } from "@/components/shared/async-section";
import { Badge } from "@/components/ui/badge";
import { fetchMyOperatorProfile } from "@/lib/api/operator-profile";
import { listMyAvailabilityRules } from "@/lib/api/scheduling";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../../components/dashboard-page-header";
import { RuleManager } from "./rule-manager";
import { SlotManager } from "./slot-manager";

/** Operator schedule: availability windows plus consultation slots. */
export function OperatorSchedule() {
  const authorized = useAuthorizedRequest();

  const loadProfile = useCallback(
    (signal: AbortSignal) =>
      authorized((token) => fetchMyOperatorProfile(token, { signal })),
    [authorized],
  );
  const profile = useApiResource(loadProfile);

  const loadRules = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listMyAvailabilityRules(token, {
          includeInactive: true,
          signal,
        }),
      ),
    [authorized],
  );
  const rules = useApiResource(loadRules);

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Operator care"
        title="Schedule and slots"
        description="Manage availability windows and the consultation slots patients can book."
      />

      <AsyncSection
        status={profile.status}
        error={profile.error}
        loadingLabel="Loading your operator profile…"
        errorTitle="Operator profile could not be loaded"
        onRetry={profile.reload}
        isRefreshing={profile.isRefreshing}
        refreshingLabel="Refreshing operator profile…"
      >
        {profile.data ? (
          <div className="space-y-6">
            <section
              aria-label="Operator identity"
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-heading text-lg font-bold text-slate-900">
                    {profile.data.name}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {profile.data.department?.name ?? "Department unavailable"}{" "}
                    · {profile.data.clinics.length} associated clinic
                    {profile.data.clinics.length === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge
                    variant="outline"
                    className={
                      profile.data.verificationStatus === "verified"
                        ? "border-emerald-600/20 bg-emerald-50 text-emerald-800"
                        : "border-amber-600/20 bg-amber-50 text-amber-800"
                    }
                  >
                    Verification: {profile.data.verificationStatus}
                  </Badge>
                  <Badge variant="outline">
                    Account: {profile.data.accountStatus}
                  </Badge>
                </div>
              </div>
            </section>

            <AsyncSection
              status={rules.status}
              error={rules.error}
              loadingLabel="Loading availability windows…"
              errorTitle="Availability windows could not be loaded"
              onRetry={rules.reload}
              isRefreshing={rules.isRefreshing}
              refreshingLabel="Refreshing availability windows…"
            >
              {rules.data ? (
                <div className="space-y-6">
                  <RuleManager
                    profile={profile.data}
                    rules={rules.data}
                    onChanged={rules.reload}
                  />
                  <SlotManager profile={profile.data} rules={rules.data} />
                </div>
              ) : null}
            </AsyncSection>
          </div>
        ) : null}
      </AsyncSection>
    </div>
  );
}
