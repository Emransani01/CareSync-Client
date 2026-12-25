"use client";

import { useCallback, useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Search, Stethoscope } from "lucide-react";

import { InlineLoader } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { fetchClinics, fetchDepartments } from "@/lib/api/discovery";
import { useApiResource } from "@/lib/hooks/use-api-resource";

/**
 * Hero search wired to the real specialist catalog. Department and city
 * options come from the live Server; submitting navigates to /doctors with
 * URL filters that the catalog parses.
 */
export function HeroSearch() {
  const fieldId = useId();
  const router = useRouter();
  const [specialty, setSpecialty] = useState("");
  const [location, setLocation] = useState("");

  const loadOptions = useCallback(async (signal: AbortSignal) => {
    const [departments, clinics] = await Promise.all([
      fetchDepartments({ page: 1, limit: 50 }, { signal }),
      fetchClinics({ page: 1, limit: 50 }, { signal }),
    ]);
    return {
      departments: departments.items,
      cities: [...new Set(clinics.items.map((clinic) => clinic.city))].sort(),
    };
  }, []);
  const options = useApiResource(loadOptions);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (specialty) {
      params.set("departmentId", specialty);
    }
    if (location) {
      params.set("city", location);
    }
    const query = params.toString();
    router.push(query ? `/doctors?${query}` : "/doctors");
  };

  return (
    <div
      id="find-care"
      className="rounded-3xl border border-white/80 bg-white/90 p-3 shadow-card backdrop-blur sm:p-4"
    >
      <form
        aria-label="Find care"
        onSubmit={handleSubmit}
        className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      >
        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={`${fieldId}-specialty`}
            className="pl-1 text-xs font-semibold text-slate-500"
          >
            <Stethoscope
              aria-hidden="true"
              className="size-3.5 text-emerald-600"
            />
            Specialty or department
          </Label>
          <Select
            id={`${fieldId}-specialty`}
            value={specialty}
            onChange={(event) => setSpecialty(event.target.value)}
            disabled={options.isLoading}
          >
            <option value="">Any specialty</option>
            {(options.data?.departments ?? []).map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={`${fieldId}-location`}
            className="pl-1 text-xs font-semibold text-slate-500"
          >
            <MapPin aria-hidden="true" className="size-3.5 text-emerald-600" />
            Location
          </Label>
          <Select
            id={`${fieldId}-location`}
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            disabled={options.isLoading}
          >
            <option value="">Any location</option>
            {(options.data?.cities ?? []).map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </Select>
        </div>

        <Button type="submit" size="lg" className="h-12 w-full px-6 sm:w-auto">
          <Search aria-hidden="true" />
          Search
        </Button>
      </form>

      {options.isInitialLoading ? (
        <div className="mt-3 px-1">
          <InlineLoader label="Loading search filters…" />
        </div>
      ) : null}

      {options.isError ? (
        <p
          className="mt-3 flex flex-wrap items-center gap-2 px-1 text-xs text-rose-600"
          role="status"
        >
          Search filters are temporarily unavailable. You can still browse all
          specialists.
          <button
            type="button"
            onClick={options.reload}
            className="font-semibold text-rose-700 underline underline-offset-2 hover:text-rose-800"
          >
            Retry
          </button>
        </p>
      ) : null}

      {(options.data?.departments.length ?? 0) > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 px-1 pb-1 text-xs text-slate-500">
          <span className="font-medium">Popular:</span>
          {options.data?.departments.slice(0, 3).map((department) => {
            const selected = specialty === department.id;
            return (
              <button
                key={department.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSpecialty(department.id)}
                className={
                  selected
                    ? "rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 font-medium text-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus-visible:outline-none"
                    : "rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus-visible:outline-none"
                }
              >
                {department.name}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
