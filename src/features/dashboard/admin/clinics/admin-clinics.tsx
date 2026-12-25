"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import {
  Building2,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  ShieldX,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { ListSkeleton } from "@/components/shared/loading-skeletons";
import { InlineLoader } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createClinic,
  listClinicsForAdmin,
  unverifyClinic,
  updateClinic,
  verifyClinic,
  type AdminClinic,
} from "@/lib/api/admin-clinics";
import {
  fetchBangladeshLocations,
  fetchDepartments,
} from "@/lib/api/discovery";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../../components/dashboard-page-header";
import { DashboardPagination } from "../../components/dashboard-pagination";
import { ConfirmButton } from "../../components/confirm-button";

const PAGE_SIZE = 8;

type VerificationFilter = "all" | "pending" | "verified" | "rejected";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p id={id} className="text-xs text-rose-600">
      {message}
    </p>
  );
}

function statusBadgeClasses(status: AdminClinic["verificationStatus"]): string {
  switch (status) {
    case "verified":
      return "border-emerald-600/20 bg-emerald-50 text-emerald-800";
    case "rejected":
      return "border-rose-600/20 bg-rose-50 text-rose-800";
    default:
      return "border-amber-600/20 bg-amber-50 text-amber-800";
  }
}

function ClinicForm({
  clinic,
  onSaved,
  onCancel,
}: {
  clinic?: AdminClinic;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const authorized = useAuthorizedRequest();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [division, setDivision] = useState(clinic?.division ?? "");
  const [district, setDistrict] = useState(clinic?.district ?? "");

  const locationLoader = useCallback(
    (signal: AbortSignal) => fetchBangladeshLocations({ signal }),
    [],
  );
  const locations = useApiResource(locationLoader);
  const departmentLoader = useCallback(
    (signal: AbortSignal) =>
      fetchDepartments({ page: 1, limit: 50 }, { signal }),
    [],
  );
  const departments = useApiResource(departmentLoader);

  const divisions = locations.data ?? [];
  const selectedDivision = divisions.find((item) => item.slug === division);
  const districtGroups = selectedDivision ? [selectedDivision] : divisions;

  const handleDivisionChange = (value: string) => {
    setDivision(value);
    if (value !== division && district) {
      setDistrict("");
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busyRef.current) {
      return;
    }
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const address = String(formData.get("address") ?? "").trim();
    const city = String(formData.get("city") ?? "").trim();
    const upazila = String(formData.get("upazila") ?? "").trim();
    const longitude = Number(formData.get("longitude"));
    const latitude = Number(formData.get("latitude"));
    const description = String(formData.get("description") ?? "").trim();
    const slug = String(formData.get("slug") ?? "").trim();
    const amenities = String(formData.get("amenities") ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    const nextErrors: Record<string, string> = {};
    if (name.length === 0) nextErrors.name = "Clinic name is required.";
    if (address.length === 0) nextErrors.address = "Address is required.";
    if (city.length === 0) nextErrors.city = "City is required.";
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      nextErrors.longitude = "Longitude must be between -180 and 180.";
    }
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      nextErrors.latitude = "Latitude must be between -90 and 90.";
    }
    if ((division === "") !== (district === "")) {
      nextErrors.district = "Division and district must be provided together.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    busyRef.current = true;
    setErrors({});
    setBusy(true);
    const departmentIds = formData
      .getAll("departmentIds")
      .map((value) => String(value));
    try {
      await authorized((token) => {
        if (clinic) {
          return updateClinic(
            clinic.id,
            {
              name,
              slug,
              address,
              city,
              ...(upazila ? { upazila } : { upazila: null }),
              ...(division ? { division } : { division: null, district: null }),
              ...(description ? { description } : { description: null }),
              location: {
                type: "Point",
                coordinates: [longitude, latitude],
              },
              departmentIds,
              amenities,
            },
            token,
          );
        }
        return createClinic(
          {
            name,
            ...(slug ? { slug } : {}),
            address,
            city,
            ...(upazila ? { upazila } : {}),
            ...(division ? { division, district } : {}),
            ...(description ? { description } : {}),
            location: {
              type: "Point",
              coordinates: [longitude, latitude],
            },
            departmentIds,
            amenities,
          },
          token,
        );
      });
      toast.success(clinic ? "Clinic updated" : "Clinic created");
      onSaved();
    } catch (caught) {
      toast.error(
        clinic ? "Clinic could not be updated" : "Clinic could not be created",
        { description: errorMessageFor(caught) },
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const prefix = clinic?.id ?? "new";

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="mt-4 grid gap-3 rounded-3xl border border-emerald-600/15 bg-emerald-50/40 p-4 sm:grid-cols-2"
      noValidate
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-name`}>Clinic name</Label>
        <Input
          id={`${prefix}-name`}
          name="name"
          defaultValue={clinic?.name ?? ""}
          disabled={busy}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? `${prefix}-name-error` : undefined}
        />
        <FieldError id={`${prefix}-name-error`} message={errors.name} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-slug`}>Slug (optional)</Label>
        <Input
          id={`${prefix}-slug`}
          name="slug"
          defaultValue={clinic?.slug ?? ""}
          placeholder="Derived from the name when empty"
          disabled={busy}
        />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${prefix}-address`}>Address</Label>
        <Input
          id={`${prefix}-address`}
          name="address"
          defaultValue={clinic?.address ?? ""}
          disabled={busy}
          aria-invalid={Boolean(errors.address)}
          aria-describedby={
            errors.address ? `${prefix}-address-error` : undefined
          }
        />
        <FieldError id={`${prefix}-address-error`} message={errors.address} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-city`}>City / area</Label>
        <Input
          id={`${prefix}-city`}
          name="city"
          defaultValue={clinic?.city ?? ""}
          disabled={busy}
          aria-invalid={Boolean(errors.city)}
          aria-describedby={errors.city ? `${prefix}-city-error` : undefined}
        />
        <FieldError id={`${prefix}-city-error`} message={errors.city} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-division`}>Division</Label>
        <Select
          id={`${prefix}-division`}
          name="division"
          value={division}
          onChange={(event) => handleDivisionChange(event.target.value)}
          disabled={busy || locations.isLoading || locations.isError}
          aria-busy={locations.isInitialLoading || undefined}
        >
          <option value="">Not set</option>
          {divisions.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-district`}>District</Label>
        <Select
          id={`${prefix}-district`}
          name="district"
          value={district}
          onChange={(event) => setDistrict(event.target.value)}
          disabled={busy || locations.isLoading || locations.isError}
          aria-busy={locations.isInitialLoading || undefined}
          aria-invalid={Boolean(errors.district)}
          aria-describedby={
            errors.district ? `${prefix}-district-error` : undefined
          }
        >
          <option value="">Not set</option>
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
        <FieldError id={`${prefix}-district-error`} message={errors.district} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-upazila`}>Upazila (optional)</Label>
        <Input
          id={`${prefix}-upazila`}
          name="upazila"
          defaultValue={clinic?.upazila ?? ""}
          maxLength={100}
          disabled={busy}
          placeholder="Enter source-confirmed upazila"
        />
      </div>
      {locations.isInitialLoading ? (
        <div className="sm:col-span-2">
          <InlineLoader label="Loading locations…" />
        </div>
      ) : locations.isError ? (
        <p
          role="status"
          className="flex flex-wrap items-center gap-2 text-xs text-rose-600 sm:col-span-2"
        >
          Locations could not be loaded.
          <button
            type="button"
            onClick={locations.reload}
            className="font-semibold text-rose-700 underline underline-offset-2 hover:text-rose-800"
          >
            Retry
          </button>
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${prefix}-longitude`}>Longitude</Label>
          <Input
            id={`${prefix}-longitude`}
            name="longitude"
            type="number"
            step="any"
            defaultValue={clinic?.location.coordinates[0] ?? ""}
            disabled={busy}
            aria-invalid={Boolean(errors.longitude)}
            aria-describedby={
              errors.longitude ? `${prefix}-longitude-error` : undefined
            }
          />
          <FieldError
            id={`${prefix}-longitude-error`}
            message={errors.longitude}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${prefix}-latitude`}>Latitude</Label>
          <Input
            id={`${prefix}-latitude`}
            name="latitude"
            type="number"
            step="any"
            defaultValue={clinic?.location.coordinates[1] ?? ""}
            disabled={busy}
            aria-invalid={Boolean(errors.latitude)}
            aria-describedby={
              errors.latitude ? `${prefix}-latitude-error` : undefined
            }
          />
          <FieldError id={`${prefix}-latitude-error`} message={errors.latitude} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-amenities`}>Amenities (comma separated)</Label>
        <Input
          id={`${prefix}-amenities`}
          name="amenities"
          defaultValue={clinic?.amenities.join(", ") ?? ""}
          disabled={busy}
        />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${prefix}-description`}>Description</Label>
        <Textarea
          id={`${prefix}-description`}
          name="description"
          defaultValue={clinic?.description ?? ""}
          disabled={busy}
        />
      </div>
      <fieldset className="space-y-2 sm:col-span-2">
        <legend className="text-sm font-medium text-slate-700">
          Departments
        </legend>
        {departments.isLoading ? (
          <InlineLoader label="Loading departments…" />
        ) : departments.isError ? (
          <p className="flex flex-wrap items-center gap-2 text-xs text-rose-600">
            Departments are unavailable right now.
            <button
              type="button"
              className="font-semibold underline underline-offset-2"
              onClick={departments.reload}
            >
              Retry
            </button>
          </p>
        ) : null}
        <div className="grid gap-2 sm:grid-cols-2">
          {(departments.data?.items ?? []).map((department) => (
            <label
              key={department.id}
              className="flex items-center gap-2 text-sm text-slate-700"
            >
              <input
                type="checkbox"
                name="departmentIds"
                value={department.id}
                defaultChecked={clinic?.departmentIds.includes(department.id)}
                disabled={busy}
                className="size-4 rounded border-slate-300"
              />
              {department.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" size="sm" disabled={busy} loading={busy}>
          {busy ? "Saving…" : clinic ? "Save changes" : "Create clinic"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={onCancel}
        >
          <X aria-hidden="true" />
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** Admin clinic directory: list, filter, create, edit, verify, and unverify. */
export function AdminClinics() {
  const authorized = useAuthorizedRequest();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [divisionFilter, setDivisionFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<VerificationFilter>("all");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const verificationBusyRef = useRef(false);

  const locationLoader = useCallback(
    (signal: AbortSignal) => fetchBangladeshLocations({ signal }),
    [],
  );
  const locations = useApiResource(locationLoader);
  const divisions = locations.data ?? [];
  const selectedDivision = divisions.find(
    (item) => item.slug === divisionFilter,
  );
  const districtGroups = selectedDivision ? [selectedDivision] : divisions;

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listClinicsForAdmin(
          {
            ...(search ? { q: search } : {}),
            ...(divisionFilter ? { division: divisionFilter } : {}),
            ...(districtFilter ? { district: districtFilter } : {}),
            ...(statusFilter !== "all"
              ? { verificationStatus: statusFilter }
              : {}),
            page,
            limit: PAGE_SIZE,
          },
          token,
          { signal },
        ),
      ),
    [authorized, search, divisionFilter, districtFilter, statusFilter, page],
  );
  const resource = useApiResource(loader);

  const changeVerification = async (
    clinic: AdminClinic,
    action: "verify" | "unverify",
  ) => {
    if (verificationBusyRef.current) {
      return;
    }
    verificationBusyRef.current = true;
    setBusyId(clinic.id);
    try {
      await authorized((token) =>
        action === "verify"
          ? verifyClinic(clinic.id, "", token)
          : unverifyClinic(clinic.id, "", token),
      );
      toast.success(
        action === "verify" ? "Clinic verified" : "Clinic verification revoked",
      );
      resource.reload();
    } catch (caught) {
      toast.error("Verification could not be changed", {
        description: errorMessageFor(caught),
      });
    } finally {
      verificationBusyRef.current = false;
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Admin platform"
        title="Clinic management"
        description="Create, review, and verify CareSync clinics with canonical Bangladesh locations."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form
          className="flex flex-1 flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(searchInput.trim());
            setPage(1);
          }}
        >
          <div className="relative min-w-[12rem] flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500"
            />
            <Input
              aria-label="Search clinics"
              placeholder="Search name, slug, address or city"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by division"
            value={divisionFilter}
            disabled={locations.isLoading || locations.isError}
            aria-busy={locations.isInitialLoading || undefined}
            onChange={(event) => {
              const value = event.target.value;
              setDivisionFilter(value);
              const nextDivision = divisions.find((item) => item.slug === value);
              if (
                districtFilter &&
                nextDivision &&
                !nextDivision.districts.some(
                  (item) => item.slug === districtFilter,
                )
              ) {
                setDistrictFilter("");
              }
              setPage(1);
            }}
            className="w-auto min-w-[9rem]"
          >
            <option value="">All divisions</option>
            {divisions.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by district"
            value={districtFilter}
            disabled={locations.isLoading || locations.isError}
            aria-busy={locations.isInitialLoading || undefined}
            onChange={(event) => {
              setDistrictFilter(event.target.value);
              setPage(1);
            }}
            className="w-auto min-w-[9rem]"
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
          <Select
            aria-label="Filter by verification status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as VerificationFilter);
              setPage(1);
            }}
            className="w-auto min-w-[9rem]"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </Select>
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
        <Button
          size="sm"
          onClick={() => {
            setCreating((value) => !value);
            setEditingId(null);
          }}
        >
          <Plus aria-hidden="true" />
          New clinic
        </Button>
      </div>

      {locations.isInitialLoading ? (
        <InlineLoader label="Loading locations…" />
      ) : locations.isError ? (
        <p
          role="status"
          className="flex flex-wrap items-center gap-2 text-xs text-rose-600"
        >
          Location filters could not be loaded.
          <button
            type="button"
            onClick={locations.reload}
            className="font-semibold text-rose-700 underline underline-offset-2 hover:text-rose-800"
          >
            Retry
          </button>
        </p>
      ) : null}

      {creating ? (
        <ClinicForm
          onSaved={() => {
            setCreating(false);
            resource.reload();
          }}
          onCancel={() => setCreating(false)}
        />
      ) : null}

      <AsyncSection
        status={resource.status}
        error={resource.error}
        isEmpty={resource.data?.items.length === 0}
        loadingLabel="Loading clinics…"
        errorTitle="Clinics could not be loaded"
        emptyTitle="No clinics match these filters"
        emptyDescription="Adjust the search or create the first clinic."
        onRetry={resource.reload}
        skeleton={<ListSkeleton label="Loading clinics…" count={4} />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Updating clinics…"
      >
        {resource.data ? (
          <>
            <ul className="grid gap-3">
              {resource.data.items.map((clinic) => (
                <li key={clinic.id}>
                  <article className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
                          <Building2 aria-hidden="true" className="size-5" />
                        </span>
                        <div>
                          <h2 className="font-heading text-lg font-bold text-slate-900">
                            {clinic.name}
                          </h2>
                          <p className="flex items-center gap-1 text-xs text-slate-500">
                            <MapPin aria-hidden="true" className="size-3.5" />
                            {[
                              clinic.address,
                              clinic.city,
                              clinic.district,
                              clinic.division,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={statusBadgeClasses(clinic.verificationStatus)}
                      >
                        {clinic.verificationStatus}
                      </Badge>
                    </div>

                    <p className="mt-3 text-xs text-slate-500">
                      {clinic.departmentIds.length} department
                      {clinic.departmentIds.length === 1 ? "" : "s"} ·{" "}
                      {clinic.amenities.length} amenities
                      {clinic.verifiedAt
                        ? ` · verified ${new Date(clinic.verifiedAt).toLocaleDateString()}`
                        : ""}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setEditingId(
                            editingId === clinic.id ? null : clinic.id,
                          )
                        }
                      >
                        <Pencil aria-hidden="true" />
                        {editingId === clinic.id ? "Close editor" : "Edit"}
                      </Button>
                      {clinic.verificationStatus !== "verified" ? (
                        <ConfirmButton
                          label="Verify clinic"
                          confirmLabel="Confirm verification"
                          description="This marks the clinic as verified and publicly discoverable. Confirm that you reviewed its information."
                          variant="default"
                          disabled={busyId === clinic.id}
                          loading={busyId === clinic.id}
                          onConfirm={() =>
                            void changeVerification(clinic, "verify")
                          }
                        />
                      ) : (
                        <ConfirmButton
                          label="Revoke verification"
                          confirmLabel="Confirm revocation"
                          description="This returns the clinic to pending and hides it from public discovery."
                          variant="destructive"
                          disabled={busyId === clinic.id}
                          loading={busyId === clinic.id}
                          onConfirm={() =>
                            void changeVerification(clinic, "unverify")
                          }
                        />
                      )}
                      {clinic.verificationStatus === "verified" ? (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                          <ShieldCheck aria-hidden="true" className="size-4" />
                          Publicly discoverable
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                          <ShieldX aria-hidden="true" className="size-4" />
                          Not publicly discoverable
                        </span>
                      )}
                    </div>

                    {editingId === clinic.id ? (
                      <ClinicForm
                        clinic={clinic}
                        onSaved={() => {
                          setEditingId(null);
                          resource.reload();
                        }}
                        onCancel={() => setEditingId(null)}
                      />
                    ) : null}
                  </article>
                </li>
              ))}
            </ul>
            <DashboardPagination
              page={resource.data.pagination.page}
              totalPages={resource.data.pagination.totalPages}
              totalItems={resource.data.pagination.totalItems}
              hasNextPage={resource.data.pagination.hasNextPage}
              hasPreviousPage={resource.data.pagination.hasPreviousPage}
              onChange={setPage}
              label="Clinic pages"
              loading={resource.isRefreshing}
            />
          </>
        ) : null}
      </AsyncSection>
    </div>
  );
}
