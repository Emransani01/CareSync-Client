import Link from "next/link";
import {
  BadgeCheck,
  CalendarPlus,
  MapPin,
  Star,
  Stethoscope,
} from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import type { OperatorListItem } from "@/lib/api/discovery";
import type { OperatorRatingSummary } from "@/lib/api/reviews";
import { formatPoishaRange } from "@/lib/format";

interface OperatorCardProps {
  operator: OperatorListItem;
  /** Present only when the record came from a rating-aware endpoint. */
  rating?: OperatorRatingSummary | null;
  bookingHref?: string;
}

/**
 * Real verified-specialist card used by the homepage and Find Specialists
 * pages. All values come from the Server discovery/review DTOs.
 */
export function OperatorCard({
  operator,
  rating = null,
  bookingHref,
}: OperatorCardProps) {
  const primaryClinic = operator.clinics[0];
  const extraClinics = Math.max(operator.clinics.length - 1, 0);
  const bookHref = bookingHref ?? `/appointments?operatorId=${operator.id}`;

  return (
    <article className="group flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-card">
      <div className="flex items-start gap-3">
        <Avatar
          name={operator.name}
          src={operator.avatarUrl}
          className="size-14 text-base"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-lg leading-snug font-bold text-slate-900">
            <Link
              href={`/doctors/${operator.id}`}
              className="rounded-lg underline-offset-4 hover:text-emerald-700 hover:underline focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
            >
              {operator.name}
            </Link>
          </h3>
          {operator.professionalTitle ? (
            <p className="mt-1 text-xs font-medium text-slate-500">
              {operator.professionalTitle}
            </p>
          ) : null}
          <p className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-600">
            <Stethoscope aria-hidden="true" className="size-3.5" />
            {operator.specialties.length > 0
              ? operator.specialties.map((specialty) => specialty.name).join(" · ")
              : operator.department?.name ?? "General practice"}
          </p>
          <Badge
            variant="outline"
            className="mt-2 w-fit"
            title={
              operator.directoryRecordType === "demo"
                ? "Illustrative demo content, not a real doctor listing."
                : "Real doctor profile reviewed by CareSync for directory publication. This is separate from BM&DC evidence confirmation."
            }
          >
            {operator.directoryRecordType === "demo"
              ? "Illustrative demo"
              : "Real doctor listing"}
          </Badge>
        </div>
        {operator.bmdcEvidenceConfirmed === true ? (
          <Badge
            variant="soft"
            className="shrink-0"
            title="CareSync reviewed authoritative BM&DC evidence; this is not an official BM&DC verification."
          >
            <BadgeCheck aria-hidden="true" />
            BM&DC evidence reviewed
          </Badge>
        ) : (
          <Badge variant="outline" className="shrink-0">
            Not confirmed by CareSync
          </Badge>
        )}
      </div>

      {operator.qualifications.length > 0 ? (
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          {operator.qualifications.join(" · ")}
        </p>
      ) : null}

      <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            Experience
          </dt>
          <dd className="mt-0.5 font-semibold text-slate-800">
            {operator.experienceYears !== undefined
              ? `${operator.experienceYears} years`
              : "Not listed"}
          </dd>
        </div>
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            Fee range
          </dt>
          <dd className="mt-0.5 font-semibold text-slate-800">
            {formatPoishaRange(operator.availableFeeRange)}
          </dd>
        </div>
      </dl>

      {rating && rating.averageRating !== null ? (
        <p
          className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-slate-700"
          aria-label={`Rated ${rating.averageRating} out of 5 from ${rating.reviewCount} approved reviews`}
        >
          <Star
            aria-hidden="true"
            className="size-4 fill-amber-400 text-amber-400"
          />
          {rating.averageRating.toFixed(1)}
          <span className="text-xs font-normal text-slate-500">
            ({rating.reviewCount} reviews)
          </span>
        </p>
      ) : null}

      {primaryClinic ? (
        <p className="mt-3 flex items-start gap-1 text-xs text-slate-500">
          <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>
            {primaryClinic.name}, {primaryClinic.city}
            {extraClinics > 0 ? ` +${extraClinics} more` : ""}
          </span>
        </p>
      ) : null}

      <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-4">
        <ButtonLink
          href={`/doctors/${operator.id}`}
          variant="outline"
          size="sm"
          className="flex-1"
        >
          View profile
        </ButtonLink>
        <ButtonLink href={bookHref} size="sm" className="flex-1">
          <CalendarPlus aria-hidden="true" />
          Book
        </ButtonLink>
      </div>
    </article>
  );
}
