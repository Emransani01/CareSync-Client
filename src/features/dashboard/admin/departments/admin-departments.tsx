"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { Plus, Save, Search, Stethoscope, X } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { ListSkeleton } from "@/components/shared/loading-skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  activateDepartment,
  createDepartment,
  deactivateDepartment,
  listDepartmentsForAdmin,
  updateDepartment,
  type DepartmentAdmin,
} from "@/lib/api/admin-departments";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { formatDateTime } from "@/lib/format";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../../components/dashboard-page-header";
import { DashboardPagination } from "../../components/dashboard-pagination";
import { ConfirmButton } from "../../components/confirm-button";
import { parseDepartmentForm } from "./department-form-schema";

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

function EditDepartmentForm({
  department,
  onSaved,
  onCancel,
}: {
  department: DepartmentAdmin;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const authorized = useAuthorizedRequest();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busyRef.current) {
      return;
    }
    const parsed = parseDepartmentForm(new FormData(event.currentTarget));
    if (!parsed.success) {
      setErrors(parsed.errors);
      return;
    }
    busyRef.current = true;
    setErrors({});
    setBusy(true);
    try {
      await authorized((token) =>
        updateDepartment(
          department.id,
          {
            name: parsed.data.name,
            ...(parsed.data.slug ? { slug: parsed.data.slug } : {}),
            description:
              parsed.data.description.length > 0
                ? parsed.data.description
                : null,
            icon: parsed.data.icon.length > 0 ? parsed.data.icon : null,
          },
          token,
        ),
      );
      toast.success("Department updated");
      onSaved();
    } catch (caught) {
      toast.error("Department could not be updated", {
        description: errorMessageFor(caught),
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="mt-3 grid gap-3 sm:grid-cols-2" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor={`edit-name-${department.id}`}>Name</Label>
        <Input
          id={`edit-name-${department.id}`}
          name="name"
          defaultValue={department.name}
          disabled={busy}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? `edit-name-error-${department.id}` : undefined}
        />
        <FieldError id={`edit-name-error-${department.id}`} message={errors.name} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`edit-slug-${department.id}`}>Slug</Label>
        <Input
          id={`edit-slug-${department.id}`}
          name="slug"
          defaultValue={department.slug}
          disabled={busy}
          aria-invalid={Boolean(errors.slug)}
          aria-describedby={errors.slug ? `edit-slug-error-${department.id}` : undefined}
        />
        <FieldError id={`edit-slug-error-${department.id}`} message={errors.slug} />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`edit-description-${department.id}`}>Description</Label>
        <Textarea
          id={`edit-description-${department.id}`}
          name="description"
          defaultValue={department.description ?? ""}
          disabled={busy}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={
            errors.description
              ? `edit-description-error-${department.id}`
              : undefined
          }
        />
        <FieldError
          id={`edit-description-error-${department.id}`}
          message={errors.description}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`edit-icon-${department.id}`}>Icon key</Label>
        <Input
          id={`edit-icon-${department.id}`}
          name="icon"
          defaultValue={department.icon ?? ""}
          disabled={busy}
          aria-invalid={Boolean(errors.icon)}
          aria-describedby={errors.icon ? `edit-icon-error-${department.id}` : undefined}
        />
        <FieldError id={`edit-icon-error-${department.id}`} message={errors.icon} />
      </div>
      <div className="flex items-end gap-2">
        <Button type="submit" size="sm" disabled={busy} loading={busy}>
          <Save aria-hidden="true" />
          {busy ? "Saving…" : "Save"}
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

/** Admin department directory: create, edit, search, and activate/deactivate. */
export function AdminDepartments() {
  const authorized = useAuthorizedRequest();
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">(
    "all",
  );
  const [page, setPage] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
  const creatingRef = useRef(false);
  const statusBusyRef = useRef(false);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listDepartmentsForAdmin(
          {
            ...(search ? { q: search } : {}),
            ...(statusFilter !== "all"
              ? { isActive: statusFilter === "active" }
              : {}),
            page,
            limit: 10,
          },
          token,
          { signal },
        ),
      ),
    [authorized, search, statusFilter, page],
  );
  const resource = useApiResource(loader);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (creatingRef.current) {
      return;
    }
    const form = event.currentTarget;
    const parsed = parseDepartmentForm(new FormData(form));
    if (!parsed.success) {
      setCreateErrors(parsed.errors);
      return;
    }
    creatingRef.current = true;
    setCreateErrors({});
    setCreating(true);
    try {
      await authorized((token) =>
        createDepartment(
          {
            name: parsed.data.name,
            ...(parsed.data.slug ? { slug: parsed.data.slug } : {}),
            ...(parsed.data.description
              ? { description: parsed.data.description }
              : {}),
            ...(parsed.data.icon ? { icon: parsed.data.icon } : {}),
          },
          token,
        ),
      );
      toast.success("Department created");
      form.reset();
      resource.reload();
    } catch (caught) {
      toast.error("Department could not be created", {
        description: errorMessageFor(caught),
      });
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  };

  const changeStatus = async (department: DepartmentAdmin) => {
    if (statusBusyRef.current) {
      return;
    }
    statusBusyRef.current = true;
    setStatusBusyId(department.id);
    try {
      await authorized((token) =>
        department.isActive
          ? deactivateDepartment(department.id, "", token)
          : activateDepartment(department.id, "", token),
      );
      toast.success(
        department.isActive
          ? "Department deactivated"
          : "Department activated",
      );
      resource.reload();
    } catch (caught) {
      toast.error("Department status could not be changed", {
        description: errorMessageFor(caught),
      });
    } finally {
      statusBusyRef.current = false;
      setStatusBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Admin platform"
        title="Departments"
        description="Manage the platform's medical categories. Inactive departments stay stored but are hidden from public discovery and new registrations."
      />

      <section
        aria-labelledby="create-department-heading"
        className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft sm:p-5"
      >
        <h2
          id="create-department-heading"
          className="font-heading text-base font-bold text-slate-900"
        >
          Create department
        </h2>
        <form
          onSubmit={(event) => void handleCreate(event)}
          className="mt-3 grid gap-3 sm:grid-cols-2"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="create-department-name">Name</Label>
            <Input
              id="create-department-name"
              name="name"
              placeholder="Cardiology"
              disabled={creating}
              aria-invalid={Boolean(createErrors.name)}
              aria-describedby={
                createErrors.name ? "create-department-name-error" : undefined
              }
            />
            <FieldError id="create-department-name-error" message={createErrors.name} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="create-department-slug">Slug (optional)</Label>
            <Input
              id="create-department-slug"
              name="slug"
              placeholder="generated-from-name"
              disabled={creating}
              aria-invalid={Boolean(createErrors.slug)}
              aria-describedby={
                createErrors.slug ? "create-department-slug-error" : undefined
              }
            />
            <FieldError id="create-department-slug-error" message={createErrors.slug} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="create-department-description">Description</Label>
            <Textarea
              id="create-department-description"
              name="description"
              disabled={creating}
              aria-invalid={Boolean(createErrors.description)}
              aria-describedby={
                createErrors.description
                  ? "create-department-description-error"
                  : undefined
              }
            />
            <FieldError
              id="create-department-description-error"
              message={createErrors.description}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="create-department-icon">Icon key (optional)</Label>
            <Input
              id="create-department-icon"
              name="icon"
              placeholder="heart-pulse"
              disabled={creating}
              aria-invalid={Boolean(createErrors.icon)}
              aria-describedby={
                createErrors.icon ? "create-department-icon-error" : undefined
              }
            />
            <FieldError id="create-department-icon-error" message={createErrors.icon} />
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={creating} loading={creating}>
              <Plus aria-hidden="true" />
              {creating ? "Creating…" : "Create department"}
            </Button>
          </div>
        </form>
      </section>

      <div className="flex flex-wrap items-end gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(searchInput.trim());
            setPage(1);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="department-search">Search</Label>
            <Input
              id="department-search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Name, slug, or description"
            />
          </div>
          <Button type="submit" variant="outline">
            <Search aria-hidden="true" />
            Search
          </Button>
          {search ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSearchInput("");
                setSearch("");
                setPage(1);
              }}
            >
              Clear
            </Button>
          ) : null}
        </form>
        <div className="space-y-1.5">
          <Label htmlFor="department-status-filter">Status</Label>
          <Select
            id="department-status-filter"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(
                event.target.value as "all" | "active" | "inactive",
              );
              setPage(1);
            }}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </div>

      <AsyncSection
        status={resource.status}
        error={resource.error}
        isEmpty={resource.data?.items.length === 0}
        loadingLabel="Loading departments…"
        errorTitle="Departments could not be loaded"
        emptyTitle="No departments match these filters"
        emptyDescription="Create a department or change the search and status filters."
        onRetry={resource.reload}
        skeleton={<ListSkeleton label="Loading departments…" count={4} />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Updating departments…"
      >
        {resource.data ? (
          <>
            <ul className="grid gap-3">
              {resource.data.items.map((department) => (
                <li key={department.id}>
                  <article className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
                          <Stethoscope aria-hidden="true" className="size-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-heading text-base font-bold text-slate-900">
                            {department.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            /{department.slug} · updated{" "}
                            {formatDateTime(department.updatedAt)}
                          </p>
                          {department.description ? (
                            <p className="mt-1 max-w-2xl text-sm text-slate-600">
                              {department.description}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className={
                            department.isActive
                              ? "border-emerald-600/20 bg-emerald-50 text-emerald-800"
                              : "border-slate-300 bg-slate-100 text-slate-600"
                          }
                        >
                          {department.isActive ? "Active" : "Inactive"}
                        </Badge>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setEditingId(
                              editingId === department.id ? null : department.id,
                            )
                          }
                        >
                          {editingId === department.id ? "Close" : "Edit"}
                        </Button>
                        <ConfirmButton
                          label={department.isActive ? "Deactivate" : "Activate"}
                          confirmLabel={
                            department.isActive
                              ? "Deactivate department"
                              : "Activate department"
                          }
                          description={
                            department.isActive
                              ? "The department is hidden from public discovery and new operator registrations."
                              : "The department becomes selectable for registration and visible in public discovery."
                          }
                          variant={
                            department.isActive ? "destructive" : "default"
                          }
                          disabled={statusBusyId === department.id}
                          loading={statusBusyId === department.id}
                          onConfirm={() => void changeStatus(department)}
                        />
                      </div>
                    </div>
                    {editingId === department.id ? (
                      <EditDepartmentForm
                        department={department}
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
              label="Department pages"
              loading={resource.isRefreshing}
            />
          </>
        ) : null}
      </AsyncSection>
    </div>
  );
}
