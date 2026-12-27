"use client";

import { useCallback, useState, type FormEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Filter, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { CardGridSkeleton } from "@/components/shared/loading-skeletons";
import { InlineLoader } from "@/components/shared/loading-state";
import { OperatorCard } from "@/components/shared/operator-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  fetchBangladeshLocations,
  fetchClinics,
  fetchDepartments,
  fetchOperators,
  type BangladeshDivisionOption,
  type DepartmentListItem,
} from "@/lib/api/discovery";
import {
  buildDoctorSearchQuery,
  DEFAULT_DOCTOR_SEARCH,
  DOCTOR_PAGE_SIZE,
  DOCTOR_SORT_FIELDS,
  DOCTOR_SORT_LABELS,
  parseDoctorSearchParams,
  poishaToTakaInput,
  takaToPoisha,
  type DoctorSearchParams,
  type DoctorSortField,
} from "@/lib/doctors/search-params";
import { useApiResource } from "@/lib/hooks/use-api-resource";

interface CatalogPaginationProps {
  page: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  onChange: (page: number) => void;
  loading?: boolean;
}

function CatalogPagination({
  page,
  totalPages,
  hasNextPage,
  hasPreviousPage,
  onChange,
  loading = false,
}: CatalogPaginationProps) {
  if (totalPages <= 1) {
    return null;
  }
  return (
    <nav
      aria-label="Specialist results pages"
      aria-busy={loading || undefined}
      className="mt-8 flex flex-wrap items-center justify-center gap-3"
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!hasPreviousPage || loading}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </Button>
      <span aria-live="polite" className="text-sm font-medium text-slate-500">
        Page {page} of {totalPages}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!hasNextPage || loading}
        onClick={() => onChange(page + 1)}
      >
        Next
      </Button>
      {loading ? <InlineLoader label="Loading page…" /> : null}
    </nav>
  );
}

interface DoctorFilterOptions {
  departments: DepartmentListItem[];
  cities: string[];
  divisions: BangladeshDivisionOption[];
}

/**
 * Filter sidebar. It is keyed by the URL query string by its parent, so
 * Back/Forward always reinitializes the dependent Division/District state from
 * the URL. District options come from the Server's canonical location tree -
 * the Client keeps no hard-coded administrative list.
 */
function DoctorFilters({
  current,
  options,
  optionsLoading,
  optionsError,
  onRetryOptions,
  onSubmit,
  onClear,
}: {
  current: DoctorSearchParams;
  options: DoctorFilterOptions | null;
  optionsLoading: boolean;
  optionsError: boolean;
  onRetryOptions: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClear: () => void;
}) {
  const [division, setDivision] = useState(current.division);
  const [district, setDistrict] = useState(current.district);
  const divisions = options?.divisions ?? [];
  const selectedDivision = divisions.find((item) => item.slug === division);
  // With no division chosen, every district stays available (grouped by
  // division); choosing a division narrows the district list to it.
  const districtGroups = selectedDivision ? [selectedDivision] : divisions;

  const handleDivisionChange = (value: string) => {
    setDivision(value);
    if (value !== division && district) {
      setDistrict("");
    }
  };

  return (
    <form
      aria-label="Filter specialists"
      onSubmit={onSubmit}
      className="h-fit rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft lg:sticky lg:top-24"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-slate-900">
          <Filter aria-hidden="true" className="size-4 text-emerald-600" />
          Filters
        </h2>
        {optionsLoading ? (
          <InlineLoader label="Loading filter options…" />
        ) : null}
      </div>

      <div className="mt-5 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="doctor-search">Search</Label>
          <Input
            id="doctor-search"
            name="q"
            type="search"
            placeholder="Name, condition, specialty…"
            defaultValue={current.q}
            maxLength={120}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="doctor-department">Department</Label>
          <Select
            id="doctor-department"
            name="departmentId"
            defaultValue={current.departmentId}
            disabled={optionsLoading}
          >
            <option value="">All departments</option>
            {(options?.departments ?? []).map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </Select>
          {optionsError ? (
            <p className="flex flex-wrap items-center gap-2 text-xs text-rose-600">
              Filter options are unavailable right now.
              <button
                type="button"
                onClick={onRetryOptions}
                className="font-semibold text-rose-700 underline underline-offset-2 hover:text-rose-800"
              >
                Retry
              </button>
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="doctor-division">Division</Label>
          <Select
            id="doctor-division"
            name="division"
            value={division}
            onChange={(event) => handleDivisionChange(event.target.value)}
            disabled={optionsLoading}
          >
            <option value="">All divisions</option>
            {divisions.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="doctor-district">District</Label>
          <Select
            id="doctor-district"
            name="district"
            value={district}
            onChange={(event) => setDistrict(event.target.value)}
            disabled={optionsLoading}
          >
            <option value="">All districts</option>
            {districtGroups.map((group) => (
              <optgroup key={group.slug} label={group.name}>
                {group.districts.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="doctor-city">City, area, or district</Label>
          <Input
            id="doctor-city"
            name="city"
            type="text"
            list="doctor-city-options"
            defaultValue={current.city}
            maxLength={100}
            placeholder="Enter a city, area, or district"
            autoComplete="address-level2"
            aria-describedby="doctor-city-hint"
          />
          <datalist id="doctor-city-options">
            {(options?.cities ?? []).map((city) => (
              <option key={city} value={city} />
            ))}
          </datalist>
          <p id="doctor-city-hint" className="text-xs text-slate-500">
            Enter any location. Matches clinic city, area, district, or address.
          </p>
        </div>

        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="mb-1.5 text-sm font-medium text-slate-700">
            Consultation fee (৳)
          </legend>
          <div className="space-y-1.5">
            <Label htmlFor="doctor-min-fee" className="text-xs">
              Minimum
            </Label>
            <Input
              id="doctor-min-fee"
              name="minFee"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              placeholder="0"
              defaultValue={poishaToTakaInput(current.minFeePoisha)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doctor-max-fee" className="text-xs">
              Maximum
            </Label>
            <Input
              id="doctor-max-fee"
              name="maxFee"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              placeholder="Any"
              defaultValue={poishaToTakaInput(current.maxFeePoisha)}
            />
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="doctor-sort">Sort by</Label>
            <Select id="doctor-sort" name="sort" defaultValue={current.sort}>
              {DOCTOR_SORT_FIELDS.map((field) => (
                <option key={field} value={field}>
                  {DOCTOR_SORT_LABELS[field]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doctor-order">Order</Label>
            <Select id="doctor-order" name="order" defaultValue={current.order}>
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </Select>
          </div>
        </div>
      </div>

      <div className="mt-5 flex gap-2">
        <Button type="submit" className="flex-1">
          <Search aria-hidden="true" />
          Apply
        </Button>
        <Button
          type="button"
          variant="outline"
          aria-label="Clear all filters"
          onClick={onClear}
        >
          <RotateCcw aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}

/**
 * Find Specialists catalog backed by the Server compound search API
 * (GET /operators with q, departmentId, minFee, maxFee, city, division,
 * district, sort, order, page, limit). Filters are mirrored in the URL for
 * shareable, back/forward friendly state.
 */
export function DoctorCatalog() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const current = parseDoctorSearchParams(searchParams);
  const searchKey = searchParams.toString();

  const loadDoctors = useCallback(
    (signal: AbortSignal) =>
      fetchOperators(
        {
          ...(current.q ? { q: current.q } : {}),
          ...(current.departmentId
            ? { departmentId: current.departmentId }
            : {}),
          ...(current.minFeePoisha !== undefined
            ? { minFee: current.minFeePoisha }
            : {}),
          ...(current.maxFeePoisha !== undefined
            ? { maxFee: current.maxFeePoisha }
            : {}),
          ...(current.city ? { city: current.city } : {}),
          ...(current.division ? { division: current.division } : {}),
          ...(current.district ? { district: current.district } : {}),
          sort: current.sort,
          order: current.order,
          page: current.page,
          limit: DOCTOR_PAGE_SIZE,
        },
        { signal },
      ),
    [
      current.q,
      current.departmentId,
      current.minFeePoisha,
      current.maxFeePoisha,
      current.city,
      current.division,
      current.district,
      current.sort,
      current.order,
      current.page,
    ],
  );
  const doctors = useApiResource(loadDoctors);

  const loadFilterOptions = useCallback(async (signal: AbortSignal) => {
    const [departments, clinics, divisions] = await Promise.all([
      fetchDepartments({ page: 1, limit: 50 }, { signal }),
      fetchClinics({ page: 1, limit: 50 }, { signal }),
      fetchBangladeshLocations({ signal }),
    ]);
    return {
      departments: departments.items,
      cities: [...new Set(clinics.items.map((clinic) => clinic.city))].sort(),
      divisions,
    };
  }, []);
  const filterOptions = useApiResource(loadFilterOptions);

  const navigate = useCallback(
    (next: DoctorSearchParams) => {
      const query = buildDoctorSearchQuery(next);
      router.push(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router],
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const minFeePoisha = takaToPoisha(String(formData.get("minFee") ?? ""));
    const maxFeePoisha = takaToPoisha(String(formData.get("maxFee") ?? ""));
    if (
      minFeePoisha !== undefined &&
      maxFeePoisha !== undefined &&
      minFeePoisha > maxFeePoisha
    ) {
      toast.error("Minimum fee cannot be greater than maximum fee.");
      return;
    }
    navigate({
      q: String(formData.get("q") ?? "").trim(),
      departmentId: String(formData.get("departmentId") ?? ""),
      ...(minFeePoisha !== undefined ? { minFeePoisha } : {}),
      ...(maxFeePoisha !== undefined ? { maxFeePoisha } : {}),
      city: String(formData.get("city") ?? ""),
      division: String(formData.get("division") ?? ""),
      district: String(formData.get("district") ?? ""),
      sort: String(formData.get("sort") ?? "name") as DoctorSortField,
      order: formData.get("order") === "desc" ? "desc" : "asc",
      page: 1,
    });
  };

  const items = doctors.data?.items ?? [];
  const pagination = doctors.data?.pagination;

  return (
    <div className="container-page grid gap-8 py-10 sm:py-12 lg:grid-cols-[320px_minmax(0,1fr)]">
      <DoctorFilters
        key={searchKey}
        current={current}
        options={filterOptions.data ?? null}
        optionsLoading={filterOptions.isInitialLoading}
        optionsError={filterOptions.isError}
        onRetryOptions={filterOptions.reload}
        onSubmit={handleSubmit}
        onClear={() => navigate(DEFAULT_DOCTOR_SEARCH)}
      />

      <div className="min-w-0">
        <AsyncSection
          status={doctors.status}
          error={doctors.error}
          isEmpty={items.length === 0}
          loadingLabel="Finding specialists…"
          errorTitle="Specialists could not be loaded"
          emptyTitle="No specialists match these filters"
          emptyDescription="Try clearing a filter or searching a different department or city."
          onRetry={doctors.reload}
          skeleton={<CardGridSkeleton label="Finding specialists…" count={6} />}
          isRefreshing={doctors.isRefreshing}
          refreshingLabel="Updating specialist results…"
          emptyAction={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate(DEFAULT_DOCTOR_SEARCH)}
            >
              <RotateCcw aria-hidden="true" />
              Reset filters
            </Button>
          }
        >
          {pagination ? (
            <p className="text-sm text-slate-500">
              Showing {items.length} of {pagination.totalItems} listed
              doctor profiles
            </p>
          ) : null}
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((operator) => (
              <li key={operator.id} className="h-full">
                <OperatorCard operator={operator} />
              </li>
            ))}
          </ul>
          {pagination ? (
            <CatalogPagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              hasNextPage={pagination.hasNextPage}
              hasPreviousPage={pagination.hasPreviousPage}
              onChange={(page) => navigate({ ...current, page })}
              loading={doctors.isRefreshing}
            />
          ) : null}
        </AsyncSection>
      </div>
    </div>
  );
}
