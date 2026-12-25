"use client";

import { useCallback, useRef, useState } from "react";
import { Building2, Link2, MapPin, Unlink } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { fetchClinics } from "@/lib/api/discovery";
import {
  addMyClinicAssociation,
  fetchMyOperatorProfile,
  removeMyClinicAssociation,
} from "@/lib/api/operator-profile";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../../components/dashboard-page-header";
import { ConfirmButton } from "../../components/confirm-button";

/**
 * Operator clinic affiliations. The Server scopes every association call to the
 * authenticated operator (`/operators/me/clinics/:clinicId`), so this page never
 * sends an operator id. Association does not change clinic verification.
 */
export function OperatorClinics() {
  const authorized = useAuthorizedRequest();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [selectedClinicId, setSelectedClinicId] = useState("");

  const loader = useCallback(
    async (signal: AbortSignal) => {
      const [profile, clinics] = await Promise.all([
        authorized((token) =>
          fetchMyOperatorProfile(token, { signal }),
        ),
        fetchClinics({ page: 1, limit: 50 }, { signal }),
      ]);
      return { profile, clinics: clinics.items };
    },
    [authorized],
  );
  const resource = useApiResource(loader);

  const associatedIds = new Set(
    resource.data?.profile.clinics.map((clinic) => clinic.id) ?? [],
  );
  const availableClinics = (resource.data?.clinics ?? []).filter(
    (clinic) => !associatedIds.has(clinic.id),
  );

  const associate = async () => {
    if (!selectedClinicId || busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      await authorized((token) =>
        addMyClinicAssociation(selectedClinicId, token),
      );
      toast.success("Clinic association added");
      setSelectedClinicId("");
      resource.reload();
    } catch (caught) {
      toast.error("Clinic could not be associated", {
        description: errorMessageFor(caught),
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const remove = async (clinicId: string) => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      await authorized((token) => removeMyClinicAssociation(clinicId, token));
      toast.success("Clinic association removed");
      resource.reload();
    } catch (caught) {
      toast.error("Clinic association could not be removed", {
        description: errorMessageFor(caught),
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Operator workspace"
        title="My clinics"
        description="Manage the clinics associated with your CareSync profile. Associations never change a clinic's verification status."
      />

      <AsyncSection
        status={resource.status}
        error={resource.error}
        loadingLabel="Loading your clinics…"
        errorTitle="Clinics could not be loaded"
        onRetry={resource.reload}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Refreshing your clinics…"
      >
        {resource.data ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <section
              aria-labelledby="associated-clinics-heading"
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
            >
              <h2
                id="associated-clinics-heading"
                className="font-heading text-lg font-bold text-slate-900"
              >
                Associated clinics
              </h2>
              {resource.data.profile.clinics.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No clinic is associated with your profile yet. Use the form to
                  add one.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {resource.data.profile.clinics.map((clinic) => (
                    <li
                      key={clinic.id}
                      className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
                          <Building2 aria-hidden="true" className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">
                            {clinic.name}
                          </p>
                          <p className="flex items-center gap-1 text-xs text-slate-500">
                            <MapPin aria-hidden="true" className="size-3.5" />
                            {clinic.address}, {clinic.city}
                            {clinic.upazila ? `, ${clinic.upazila}` : ""}
                            {clinic.district ? `, ${clinic.district}` : ""}
                            {clinic.division ? `, ${clinic.division}` : ""}
                          </p>
                          <Badge
                            variant="outline"
                            className={
                              clinic.publiclyVisible
                                ? "mt-1.5 border-emerald-600/20 bg-emerald-50 text-emerald-800"
                                : "mt-1.5 border-amber-600/20 bg-amber-50 text-amber-800"
                            }
                          >
                            {clinic.publiclyVisible
                              ? "Publicly visible"
                              : "Not publicly visible"}
                          </Badge>
                        </div>
                      </div>
                      <ConfirmButton
                        label="Remove"
                        confirmLabel="Confirm removal"
                        description="This removes the clinic from your profile. It does not change the clinic itself."
                        variant="outline"
                        disabled={busy}
                        loading={busy}
                        onConfirm={() => void remove(clinic.id)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="add-clinic-heading"
              className="h-fit rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft"
            >
              <h2
                id="add-clinic-heading"
                className="font-heading text-lg font-bold text-slate-900"
              >
                Add a clinic
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Only verified public clinics are listed here. Adding an
                association does not verify the clinic.
              </p>
              <div className="mt-4 space-y-1.5">
                <Label htmlFor="associate-clinic">Clinic</Label>
                <Select
                  id="associate-clinic"
                  value={selectedClinicId}
                  onChange={(event) => setSelectedClinicId(event.target.value)}
                  disabled={busy || availableClinics.length === 0}
                >
                  <option value="">
                    {availableClinics.length === 0
                      ? "No available clinics"
                      : "Select a clinic"}
                  </option>
                  {availableClinics.map((clinic) => (
                    <option key={clinic.id} value={clinic.id}>
                      {clinic.name} · {clinic.city}
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                className="mt-4 w-full"
                size="sm"
                disabled={!selectedClinicId}
                loading={busy}
                onClick={() => void associate()}
              >
                <Link2 aria-hidden="true" />
                {busy ? "Saving…" : "Add association"}
              </Button>
              <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-500">
                <Unlink aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                You can remove an association at any time without affecting the
                clinic.
              </p>
            </section>
          </div>
        ) : null}
      </AsyncSection>
    </div>
  );
}
