"use client";

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { TableSkeleton } from "@/components/shared/loading-skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  changeAccountRole,
  listAccounts,
  reactivateAccount,
  revokeAccountSessions,
  suspendAccount,
  type Account,
} from "@/lib/api/admin-accounts";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { DashboardPageHeader } from "../../components/dashboard-page-header";
import { DashboardPagination } from "../../components/dashboard-pagination";
import { ConfirmButton } from "../../components/confirm-button";

function AccountRow({
  account,
  onChanged,
}: {
  account: Account;
  onChanged: () => void;
}) {
  const authorized = useAuthorizedRequest();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [nextRole, setNextRole] = useState<"patient" | "operator">(
    account.role === "operator" ? "operator" : "patient",
  );

  const run = async (operation: (token: string) => Promise<unknown>, message: string) => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      await authorized(operation);
      toast.success(message);
      onChanged();
    } catch (caught) {
      toast.error("Account action failed", {
        description: errorMessageFor(caught),
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <article className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-heading text-base font-bold text-slate-900">
            {account.name}
          </p>
          <p className="truncate text-xs text-slate-500">{account.email}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {account.googleLinked ? "Google linked" : "Password account"} ·
            joined {new Date(account.createdAt).toLocaleDateString()}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline" className="capitalize">
            {account.role}
          </Badge>
          <Badge
            variant="outline"
            className={
              account.status === "active"
                ? "border-emerald-600/20 bg-emerald-50 text-emerald-800"
                : "border-rose-600/20 bg-rose-50 text-rose-800"
            }
          >
            {account.status}
          </Badge>
        </div>
      </div>

      {account.role === "admin" ? (
        <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
          Protected administrator account. Role and status changes are blocked
          by the Server.
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor={`role-${account.id}`} className="text-xs">
              Role
            </Label>
            <Select
              id={`role-${account.id}`}
              value={nextRole}
              onChange={(event) =>
                setNextRole(event.target.value as "patient" | "operator")
              }
              className="h-9 w-36"
            >
              <option value="patient">Patient</option>
              <option value="operator">Operator</option>
            </Select>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={busy}
            disabled={nextRole === account.role}
            onClick={() =>
              void run(
                (token) =>
                  changeAccountRole(account.id, nextRole, "", token),
                "Account role updated",
              )
            }
          >
            Update role
          </Button>

          {account.status === "active" ? (
            <ConfirmButton
              label="Suspend"
              confirmLabel="Suspend account"
              description="Active sessions are revoked and the user is blocked."
              loading={busy}
              onConfirm={() =>
                void run(
                  (token) => suspendAccount(account.id, "", token),
                  "Account suspended",
                )
              }
            />
          ) : (
            <ConfirmButton
              label="Reactivate"
              confirmLabel="Reactivate account"
              description="The user regains access with their existing role."
              variant="default"
              loading={busy}
              onConfirm={() =>
                void run(
                  (token) => reactivateAccount(account.id, "", token),
                  "Account reactivated",
                )
              }
            />
          )}

          <ConfirmButton
            label="Revoke sessions"
            confirmLabel="Revoke sessions"
            description="Every refresh session for this account is revoked."
            variant="outline"
            loading={busy}
            onConfirm={() =>
              void run(async (token) => {
                const result = await revokeAccountSessions(
                  account.id,
                  "",
                  token,
                );
                toast.info("Sessions revoked", {
                  description: `${result.revokedCount} session${
                    result.revokedCount === 1 ? "" : "s"
                  } revoked.`,
                });
              }, "Session revocation completed")
            }
          />
        </div>
      )}
    </article>
  );
}

/** Admin account directory with role and suspension management. */
export function AdminAccounts() {
  const authorized = useAuthorizedRequest();
  const [roleFilter, setRoleFilter] = useState<
    "all" | "admin" | "operator" | "patient"
  >("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "suspended"
  >("all");
  const [page, setPage] = useState(1);

  const loader = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listAccounts(
          {
            ...(roleFilter !== "all" ? { role: roleFilter } : {}),
            ...(statusFilter !== "all" ? { status: statusFilter } : {}),
            page,
            limit: 10,
          },
          token,
          { signal },
        ),
      ),
    [authorized, roleFilter, statusFilter, page],
  );
  const resource = useApiResource(loader);

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        eyebrow="Admin platform"
        title="Accounts"
        description="Manage every CareSync user: roles, suspensions, and refresh sessions. Administrator accounts are protected."
      />

      <div className="flex flex-wrap items-end gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft">
        <div className="space-y-1.5">
          <Label htmlFor="account-role-filter">Role</Label>
          <Select
            id="account-role-filter"
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(
                event.target.value as "all" | "admin" | "operator" | "patient",
              );
              setPage(1);
            }}
          >
            <option value="all">All roles</option>
            <option value="patient">Patient</option>
            <option value="operator">Operator</option>
            <option value="admin">Admin</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="account-status-filter">Status</Label>
          <Select
            id="account-status-filter"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(
                event.target.value as "all" | "active" | "suspended",
              );
              setPage(1);
            }}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
        </div>
      </div>

      <AsyncSection
        status={resource.status}
        error={resource.error}
        isEmpty={resource.data?.items.length === 0}
        loadingLabel="Loading accounts…"
        errorTitle="Accounts could not be loaded"
        emptyTitle="No accounts match these filters"
        emptyDescription="Try another role or status."
        onRetry={resource.reload}
        skeleton={<TableSkeleton label="Loading accounts…" columns={3} />}
        isRefreshing={resource.isRefreshing}
        refreshingLabel="Updating accounts…"
      >
        {resource.data ? (
          <>
            <ul className="grid gap-3">
              {resource.data.items.map((account) => (
                <li key={account.id}>
                  <AccountRow
                    account={account}
                    onChanged={resource.reload}
                  />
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
              label="Account pages"
              loading={resource.isRefreshing}
            />
          </>
        ) : null}
      </AsyncSection>
    </div>
  );
}
