"use client";

import Image from "next/image";
import { BadgeCheck, CalendarPlus, ShieldAlert, Star } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBdt } from "@/lib/format";
import type { DemoDoctor } from "../types";

interface DoctorCardProps {
  doctor: DemoDoctor;
}

/**
 * Presentational card for a demo doctor profile. Ratings, fees and
 * verification state are rendered exactly as supplied in the demo data and
 * the card is always labelled "Demo · Not verified".
 */
export function DoctorCard({ doctor }: DoctorCardProps) {
  const handleBook = () => {
    toast.info("Booking isn't open yet", {
      description: `${doctor.name} is an illustrative demo profile, not a real platform listing. Online booking arrives in an upcoming release.`,
    });
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-card">
      <div className="relative aspect-[5/4] w-full overflow-hidden bg-sky-50">
        <Image
          src={doctor.image}
          alt={doctor.imageAlt}
          fill
          sizes="(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 92vw"
          className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-t from-slate-950/40 via-transparent to-transparent"
        />
        {doctor.verified ? (
          <Badge className="absolute top-3 left-3 bg-white/95 text-emerald-700 backdrop-blur">
            <BadgeCheck aria-hidden="true" />
            CareSync Verified
          </Badge>
        ) : (
          <Badge
            variant="demo"
            className="absolute top-3 left-3 bg-white/95 backdrop-blur"
          >
            <ShieldAlert aria-hidden="true" />
            Demo · Not verified
          </Badge>
        )}
        <span className="absolute bottom-3 left-3 inline-flex items-center rounded-full bg-emerald-600/95 px-2.5 py-1 text-[0.68rem] font-semibold text-white backdrop-blur">
          {doctor.specialty}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-heading text-lg leading-snug font-bold text-slate-900">
          {doctor.name}
        </h3>
        <p className="mt-1 text-xs font-medium text-slate-500">
          {doctor.qualifications}
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
              Experience
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-800">
              {doctor.experienceYears} years
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
              Rating
            </dt>
            <dd
              className="mt-0.5 flex items-center gap-1 font-semibold text-slate-800"
              aria-label={`${doctor.rating} out of 5 from ${doctor.reviewCount} sample reviews (demo data)`}
            >
              <Star
                aria-hidden="true"
                className="size-3.5 fill-amber-400 text-amber-400"
              />
              {doctor.rating.toFixed(1)}
              <span className="text-xs font-normal text-slate-500">
                ({doctor.reviewCount})
              </span>
            </dd>
          </div>
        </dl>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="pt-4">
            <p className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
              Consultation fee
            </p>
            <p className="font-heading text-lg font-extrabold text-slate-900">
              {formatBdt(doctor.consultationFeeBdt)}
            </p>
          </div>
          <Button
            size="sm"
            variant="soft"
            className="mt-4 h-10 px-4"
            onClick={handleBook}
            aria-label={`Book a demo appointment with ${doctor.name}`}
          >
            <CalendarPlus aria-hidden="true" />
            Book
          </Button>
        </div>
      </div>
    </article>
  );
}

/** Loading placeholder that mirrors the doctor card layout for future API data. */
export function DoctorCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-soft"
    >
      <Skeleton className="aspect-[5/4] w-full rounded-none" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-3.5 w-1/2" />
        <div className="grid grid-cols-2 gap-2">
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
        </div>
        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-8">
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-10 w-24 rounded-full" />
        </div>
      </div>
    </div>
  );
}
