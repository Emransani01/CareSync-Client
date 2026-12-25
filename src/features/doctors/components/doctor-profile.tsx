"use client";

import { useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, CalendarPlus, MapPin } from "lucide-react";

import { AsyncSection } from "@/components/shared/async-section";
import { DetailSkeleton } from "@/components/shared/loading-skeletons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { fetchOperator } from "@/lib/api/discovery";
import { formatPoishaRange } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";

/** Public specialist detail backed by GET /operators/:id. */
export function DoctorProfile({ operatorId }: { operatorId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => fetchOperator(operatorId, { signal }),
    [operatorId],
  );
  const resource = useApiResource(loader);

  return (
    <div className="container-page py-10 sm:py-12">
      <Link
        href="/doctors"
        className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-white hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to all specialists
      </Link>

      <div className="mt-6">
        <AsyncSection
          status={resource.status}
          error={resource.error}
          loadingLabel="Loading specialist profile…"
          errorTitle="Specialist profile could not be loaded"
          onRetry={resource.reload}
          skeleton={<DetailSkeleton label="Loading specialist profile…" />}
          isRefreshing={resource.isRefreshing}
          refreshingLabel="Refreshing specialist profile…"
        >
          {resource.data ? (
            <article className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-card sm:p-8">
                <div className="flex flex-wrap items-start gap-4">
                  <Avatar
                    name={resource.data.name}
                    src={resource.data.avatarUrl}
                    className="size-20 text-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <h1 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                      {resource.data.name}
                    </h1>
                    {resource.data.professionalTitle ? (
                      <p className="mt-1 text-sm font-medium text-slate-500">
                        {resource.data.professionalTitle}
                      </p>
                    ) : null}
                    <p className="mt-1 text-sm font-medium text-slate-700">
                      {resource.data.specialties.length > 0
                        ? resource.data.specialties
                            .map((specialty) => specialty.name)
                            .join(" · ")
                        : resource.data.department?.name ?? "General practice"}
                    </p>
                    <Badge variant="outline" className="mt-2">
                      {resource.data.directoryRecordType === "demo"
                        ? "Illustrative demo profile"
                        : "Real doctor listing · reviewed by CareSync"}
                    </Badge>
                    {resource.data.bmdcEvidenceConfirmed === true ? (
                      <Badge
                        variant="soft"
                        className="mt-2"
                        title="Authoritative BM&DC evidence was reviewed by CareSync; this is not an official BM&DC verification."
                      >
                        <BadgeCheck aria-hidden="true" />
                        BM&DC evidence reviewed
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="mt-2">
                        Not confirmed by CareSync
                      </Badge>
                    )}
                    <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-500">
                      CareSync is not BM&DC&apos;s official verification
                      service.
                      {resource.data.bmdcEvidenceConfirmed === true
                        ? " Authoritative BM&DC evidence has been reviewed by CareSync."
                        : " No authoritative BM&DC confirmation has been recorded."}
                    </p>
                  </div>
                </div>

                {resource.data.bio ? (
                  <p className="mt-6 text-sm leading-relaxed text-slate-600 sm:text-base">
                    {resource.data.bio}
                  </p>
                ) : (
                  <p className="mt-6 text-sm text-slate-500">
                    This specialist has not added a biography yet.
                  </p>
                )}

                <dl className="mt-6 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-slate-50 px-4 py-3">
                    <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                      Experience
                    </dt>
                    <dd className="mt-1 font-semibold text-slate-800">
                      {resource.data.experienceYears !== undefined
                        ? `${resource.data.experienceYears} years`
                        : "Not listed"}
                    </dd>
                  </div>
                  <div className="rounded-2xl bg-slate-50 px-4 py-3">
                    <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                      Consultation fee
                    </dt>
                    <dd className="mt-1 font-semibold text-slate-800">
                      {formatPoishaRange(resource.data.availableFeeRange)}
                    </dd>
                  </div>
                </dl>

                <section aria-labelledby="qualifications-heading" className="mt-8">
                  <h2
                    id="qualifications-heading"
                    className="font-heading text-lg font-bold text-slate-900"
                  >
                    Qualifications
                  </h2>
                  {resource.data.qualifications.length > 0 ? (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {resource.data.qualifications.map((qualification) => (
                        <li key={qualification}>
                          <Badge variant="outline">{qualification}</Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500">
                      No qualifications listed.
                    </p>
                  )}
                </section>

                <section aria-labelledby="clinics-heading" className="mt-8">
                  <h2
                    id="clinics-heading"
                    className="font-heading text-lg font-bold text-slate-900"
                  >
                    Practising at
                  </h2>
                  {resource.data.clinics.length > 0 ? (
                    <ul className="mt-3 space-y-2">
                      {resource.data.clinics.map((clinic) => (
                        <li
                          key={clinic.id}
                          className="flex items-start gap-2 rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3 text-sm text-slate-700"
                        >
                          <MapPin
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0 text-emerald-600"
                          />
                          <span>
                            <span className="font-semibold">{clinic.name}</span>
                            <span className="block text-xs text-slate-500">
                              {clinic.address}, {clinic.city}
                              {clinic.upazila ? `, ${clinic.upazila}` : ""}
                              {clinic.district ? `, ${clinic.district}` : ""}
                              {clinic.division ? `, ${clinic.division}` : ""}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500">
                      No clinic affiliation is listed.
                    </p>
                  )}
                </section>
              </div>

              <aside className="h-fit rounded-[2rem] border border-emerald-600/15 bg-emerald-50/60 p-6 shadow-soft">
                <p className="text-xs font-semibold tracking-wide text-emerald-700 uppercase">
                  Ready to consult?
                </p>
                <p className="mt-2 font-heading text-2xl font-extrabold text-slate-900">
                  {formatPoishaRange(resource.data.availableFeeRange)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Fee range across available consultation slots.
                </p>
                <ButtonLink
                  href={`/appointments?operatorId=${resource.data.id}`}
                  className="mt-5 w-full"
                >
                  <CalendarPlus aria-hidden="true" />
                  Book appointment
                </ButtonLink>
                <p className="mt-3 text-xs leading-relaxed text-slate-500">
                  You will be asked to sign in before booking. Slot selection
                  and payment are completed in the appointments area.
                </p>
              </aside>
            </article>
          ) : null}
        </AsyncSection>
      </div>
    </div>
  );
}
