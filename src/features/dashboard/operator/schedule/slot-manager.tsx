"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { Pencil, X } from "lucide-react";
import { toast } from "sonner";

import { AsyncSection } from "@/components/shared/async-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { OperatorOwnProfile } from "@/lib/api/operator-profile";
import {
  createMySlot,
  deleteMySlot,
  listMySlots,
  updateMySlot,
  type AvailabilityRule,
  type ConsultationMode,
  type Slot,
  type SlotStatus,
} from "@/lib/api/scheduling";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import {
  addMinutesToTime,
  dhakaDateTimeToIso,
  isoToDhakaDateTime,
} from "@/lib/scheduling/dhaka-time";
import { DashboardPagination } from "../../components/dashboard-pagination";
import { ConfirmButton } from "../../components/confirm-button";

const SLOT_STATUS_CLASS: Record<SlotStatus, string> = {
  available: "border-emerald-600/20 bg-emerald-50 text-emerald-800",
  held: "border-amber-600/20 bg-amber-50 text-amber-800",
  booked: "border-sky-600/20 bg-sky-50 text-sky-800",
  cancelled: "border-rose-600/20 bg-rose-50 text-rose-800",
};

/**
 * Frontend overlap pre-check for slot creation/editing. The server remains
 * the final authority; this only gives the operator immediate inline feedback
 * and prevents obviously overlapping submissions. Overlap means one range
 * starts strictly before the other ends and ends strictly after it starts.
 */
export function findOverlappingSlot(
  slots: readonly Slot[],
  nextRange: { startsAt: string; endsAt: string },
  options: { excludeSlotId?: string } = {},
): Slot | undefined {
  const start = new Date(nextRange.startsAt).getTime();
  const end = new Date(nextRange.endsAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return undefined;
  }
  return slots.find((slot) => {
    if (slot.id === options.excludeSlotId) {
      return false;
    }
    // Only live, bookable/holdable slots conflict. Cancelled slots are inert.
    if (slot.status === "cancelled") {
      return false;
    }
    const slotStart = new Date(slot.startsAt).getTime();
    const slotEnd = new Date(slot.endsAt).getTime();
    if (!Number.isFinite(slotStart) || !Number.isFinite(slotEnd)) {
      return false;
    }
    return start < slotEnd && end > slotStart;
  });
}

function SlotEditForm({
  slot,
  profile,
  onSaved,
  onCancel,
}: {
  slot: Slot;
  profile: OperatorOwnProfile;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const authorized = useAuthorizedRequest();
  const initialStart = isoToDhakaDateTime(slot.startsAt);
  const initialEnd = isoToDhakaDateTime(slot.endsAt);
  const [date, setDate] = useState(initialStart.date);
  const [startTime, setStartTime] = useState(initialStart.time);
  const [endTime, setEndTime] = useState(initialEnd.time);
  const [mode, setMode] = useState<ConsultationMode>(slot.mode);
  const [clinicId, setClinicId] = useState(slot.clinicId);
  const [feeTaka, setFeeTaka] = useState(String(slot.feePoisha / 100));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingRef.current) {
      return;
    }
    const startsAt = dhakaDateTimeToIso(date, startTime);
    const endsAt = dhakaDateTimeToIso(date, endTime);
    const fee = Number(feeTaka);
    if (!startsAt || !endsAt) {
      setError("Enter a valid date and start/end times.");
      return;
    }
    if (endsAt <= startsAt) {
      setError("End time must be later than start time.");
      return;
    }
    if (!Number.isFinite(fee) || fee < 0) {
      setError("Enter a valid consultation fee.");
      return;
    }
    savingRef.current = true;
    setPending(true);
    setError(null);
    try {
      await authorized((token) =>
        updateMySlot(
          slot.id,
          { startsAt, endsAt, mode, clinicId, feePoisha: Math.round(fee * 100) },
          token,
        ),
      );
      toast.success("Slot updated");
      onSaved();
    } catch (caught) {
      const message = errorMessageFor(caught);
      setError(message);
      toast.error("Slot could not be updated", { description: message });
    } finally {
      savingRef.current = false;
      setPending(false);
    }
  };

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      className="mt-3 grid gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:grid-cols-2"
    >
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 sm:col-span-2"
        >
          {error}
        </p>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor={`edit-date-${slot.id}`}>Date</Label>
        <Input
          id={`edit-date-${slot.id}`}
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <Label htmlFor={`edit-start-${slot.id}`}>Start</Label>
          <Input
            id={`edit-start-${slot.id}`}
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`edit-end-${slot.id}`}>End</Label>
          <Input
            id={`edit-end-${slot.id}`}
            type="time"
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`edit-mode-${slot.id}`}>Mode</Label>
        <Select
          id={`edit-mode-${slot.id}`}
          value={mode}
          onChange={(event) =>
            setMode(event.target.value as ConsultationMode)
          }
        >
          <option value="online">Online</option>
          <option value="in_person">In person</option>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`edit-clinic-${slot.id}`}>Clinic</Label>
        <Select
          id={`edit-clinic-${slot.id}`}
          value={clinicId}
          onChange={(event) => setClinicId(event.target.value)}
        >
          {profile.clinics.map((clinic) => (
            <option key={clinic.id} value={clinic.id}>
              {clinic.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`edit-fee-${slot.id}`}>Fee (৳)</Label>
        <Input
          id={`edit-fee-${slot.id}`}
          type="number"
          min={0}
          step={1}
          value={feeTaka}
          onChange={(event) => setFeeTaka(event.target.value)}
        />
      </div>
      <div className="flex items-end gap-2">
        <Button type="submit" size="sm" loading={pending}>
          {pending ? "Saving…" : "Save slot"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onCancel}
          disabled={pending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

interface SlotManagerProps {
  profile: OperatorOwnProfile;
  rules: AvailabilityRule[];
}

/** State tracked during slot creation to detect overlaps */
interface SlotCreateState {
  overlapError: string | null;
  checkedAt: Date | null;
}

/** Slot creation, editing, status control, and safe removal. */
export function SlotManager({ profile, rules }: SlotManagerProps) {
  const authorized = useAuthorizedRequest();
  const [statusFilter, setStatusFilter] = useState<"all" | SlotStatus>("all");
  const [ruleFilter, setRuleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const createRef = useRef(false);
  const busyRef = useRef(false);

  const [mode, setMode] = useState<ConsultationMode>("online");
  const [clinicId, setClinicId] = useState(profile.clinics[0]?.id ?? "");
  const [ruleId, setRuleId] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [feeTaka, setFeeTaka] = useState("");
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const loadSlots = useCallback(
    (signal: AbortSignal) =>
      authorized((token) =>
        listMySlots(
          {
            ...(statusFilter !== "all" ? { status: statusFilter } : {}),
            ...(ruleFilter ? { availabilityRuleId: ruleFilter } : {}),
            page,
            limit: 8,
          },
          token,
          { signal },
        ),
      ),
    [authorized, statusFilter, ruleFilter, page],
  );
  const slots = useApiResource(loadSlots);

  const matchingRules = rules.filter(
    (rule) =>
      rule.active &&
      rule.mode === mode &&
      (clinicId === "" || rule.clinicId === clinicId),
  );
  const selectedRule = rules.find((rule) => rule.id === ruleId);

  const handleRuleChange = (nextRuleId: string) => {
    setRuleId(nextRuleId);
    const rule = rules.find((item) => item.id === nextRuleId);
    if (rule && startTime) {
      setEndTime(addMinutesToTime(startTime, rule.slotDurationMinutes));
    }
  };

  const handleStartChange = (value: string) => {
    setStartTime(value);
    if (selectedRule && value) {
      setEndTime(addMinutesToTime(value, selectedRule.slotDurationMinutes));
    }
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (createRef.current) {
      return;
    }
    const startsAt = dhakaDateTimeToIso(date, startTime);
    const endsAt = dhakaDateTimeToIso(date, endTime);
    const fee = Number(feeTaka);
    if (!ruleId) {
      setCreateError("Select an availability window.");
      return;
    }
    if (!startsAt || !endsAt) {
      setCreateError("Enter a valid date and start/end times.");
      return;
    }
    if (endsAt <= startsAt) {
      setCreateError("End time must be later than start time.");
      return;
    }
    if (!Number.isFinite(fee) || fee < 0) {
      setCreateError("Enter a valid consultation fee.");
      return;
    }
    const slotsItems = slots.data?.items ?? [];
    const overlaps = startsAt && endsAt
      ? findOverlappingSlot(slotsItems, { startsAt, endsAt })
      : undefined;
    if (overlaps) {
      setCreateError(
        `This slot overlaps with an existing ${overlaps.mode} slot from ${overlaps.startsAtDhaka} – ${overlaps.endsAtDhaka}. Adjust the date or time and try again.`,
      );
      return;
    }
    createRef.current = true;
    setCreatePending(true);
    setCreateError(null);
    try {
      await authorized((token) =>
        createMySlot(
          {
            availabilityRuleId: ruleId,
            startsAt,
            endsAt,
            feePoisha: Math.round(fee * 100),
          },
          token,
        ),
      );
      toast.success("Slot created");
      setDate("");
      setStartTime("");
      setEndTime("");
      setFeeTaka("");
      slots.reload();
    } catch (caught) {
      const message = errorMessageFor(caught);
      setCreateError(message);
      toast.error("Slot could not be created", { description: message });
    } finally {
      createRef.current = false;
      setCreatePending(false);
    }
  };

  const handleStatusChange = async (
    slot: Slot,
    nextStatus: "available" | "cancelled",
  ) => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusyId(slot.id);
    try {
      await authorized((token) =>
        updateMySlot(slot.id, { status: nextStatus }, token),
      );
      toast.success(
        nextStatus === "cancelled" ? "Slot cancelled" : "Slot reopened",
      );
      slots.reload();
    } catch (caught) {
      toast.error("Slot status could not be changed", {
        description: errorMessageFor(caught),
      });
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  };

  const handleDelete = async (slot: Slot) => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusyId(slot.id);
    try {
      await authorized((token) => deleteMySlot(slot.id, token));
      toast.success("Slot removed");
      slots.reload();
    } catch (caught) {
      toast.error("Slot could not be removed", {
        description: errorMessageFor(caught),
      });
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  };

  return (
    <section
      aria-labelledby="slots-heading"
      className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6"
    >
      <h2
        id="slots-heading"
        className="font-heading text-lg font-bold text-slate-900"
      >
        Consultation slots
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Slots are tied to your session identity. Mode, clinic, and department
        come from the selected availability window.
      </p>

      <form
        noValidate
        onSubmit={(event) => void handleCreate(event)}
        className="mt-5 grid gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        {createError ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 sm:col-span-2 xl:col-span-3"
          >
            {createError}
          </p>
        ) : null}
        <div className="space-y-1.5">
          <Label htmlFor="slot-mode">Mode</Label>
          <Select
            id="slot-mode"
            value={mode}
            onChange={(event) => {
              setMode(event.target.value as ConsultationMode);
              setRuleId("");
            }}
          >
            <option value="online">Online</option>
            <option value="in_person">In person</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slot-clinic">Clinic</Label>
          <Select
            id="slot-clinic"
            value={clinicId}
            onChange={(event) => {
              setClinicId(event.target.value);
              setRuleId("");
            }}
          >
            {profile.clinics.length === 0 ? (
              <option value="">No associated clinic</option>
            ) : null}
            {profile.clinics.map((clinic) => (
              <option key={clinic.id} value={clinic.id}>
                {clinic.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slot-rule">Availability window</Label>
          <Select
            id="slot-rule"
            value={ruleId}
            onChange={(event) => handleRuleChange(event.target.value)}
          >
            <option value="">Select window</option>
            {matchingRules.map((rule) => (
              <option key={rule.id} value={rule.id}>
                {rule.startTime}–{rule.endTime} · {rule.slotDurationMinutes}{" "}
                min
              </option>
            ))}
          </Select>
          {matchingRules.length === 0 ? (
            <p className="text-xs text-amber-700">
              Create an active availability window for this mode and clinic
              above.
            </p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slot-date">Date</Label>
          <Input
            id="slot-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slot-start">Start time</Label>
          <Input
            id="slot-start"
            type="time"
            value={startTime}
            onChange={(event) => handleStartChange(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slot-end">End time</Label>
          <Input
            id="slot-end"
            type="time"
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slot-fee">Consultation fee (৳)</Label>
          <Input
            id="slot-fee"
            type="number"
            min={0}
            step={1}
            value={feeTaka}
            onChange={(event) => setFeeTaka(event.target.value)}
          />
        </div>
        <div className="flex items-end">
          <Button type="submit" loading={createPending}>
            {createPending ? "Creating…" : "Create slot"}
          </Button>
        </div>
      </form>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="slot-filter-status" className="text-xs">
            Filter by status
          </Label>
          <Select
            id="slot-filter-status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as "all" | SlotStatus);
              setPage(1);
            }}
          >
            <option value="all">All statuses</option>
            <option value="available">Available</option>
            <option value="held">Held</option>
            <option value="booked">Booked</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slot-filter-rule" className="text-xs">
            Filter by window
          </Label>
          <Select
            id="slot-filter-rule"
            value={ruleFilter}
            onChange={(event) => {
              setRuleFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All windows</option>
            {rules.map((rule) => (
              <option key={rule.id} value={rule.id}>
                {rule.startTime}–{rule.endTime} ·{" "}
                {rule.mode === "online" ? "Online" : "In person"}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="mt-4">
        <AsyncSection
          status={slots.status}
          error={slots.error}
          isEmpty={slots.data?.items.length === 0}
          loadingLabel="Loading your slots…"
          errorTitle="Slots could not be loaded"
          emptyTitle="No slots in this view"
          emptyDescription="Create a slot from an active availability window or change the filters."
          onRetry={slots.reload}
          isRefreshing={slots.isRefreshing}
          refreshingLabel="Refreshing slots…"
        >
          {slots.data ? (
            <>
              <ul className="grid gap-3">
                {slots.data.items.map((slot) => {
                  const clinic = profile.clinics.find(
                    (item) => item.id === slot.clinicId,
                  );
                  return (
                    <li
                      key={slot.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">
                            {slot.startsAtDhaka} – {slot.endsAtDhaka}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {slot.mode === "online" ? "Online" : "In person"} ·{" "}
                            {slot.fee.display} ·{" "}
                            {clinic?.name ?? "Associated clinic"}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={SLOT_STATUS_CLASS[slot.status]}
                        >
                          {slot.status}
                        </Badge>
                      </div>

                      {editingId === slot.id ? (
                        <SlotEditForm
                          slot={slot}
                          profile={profile}
                          onSaved={() => {
                            setEditingId(null);
                            slots.reload();
                          }}
                          onCancel={() => setEditingId(null)}
                        />
                      ) : (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingId(slot.id)}
                            disabled={busyId === slot.id}
                          >
                            <Pencil aria-hidden="true" />
                            Edit
                          </Button>
                          {slot.status === "available" ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              loading={busyId === slot.id}
                              onClick={() =>
                                void handleStatusChange(slot, "cancelled")
                              }
                            >
                              <X aria-hidden="true" />
                              Cancel
                            </Button>
                          ) : null}
                          {slot.status === "cancelled" ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              loading={busyId === slot.id}
                              onClick={() =>
                                void handleStatusChange(slot, "available")
                              }
                            >
                              Reopen
                            </Button>
                          ) : null}
                          {slot.status === "available" ||
                          slot.status === "cancelled" ? (
                            <ConfirmButton
                              label="Remove"
                              confirmLabel="Remove slot"
                              description="The slot will be permanently deleted."
                              variant="outline"
                              disabled={busyId === slot.id}
                              onConfirm={() => void handleDelete(slot)}
                            />
                          ) : (
                            <span className="text-xs text-slate-500">
                              Held or booked slots cannot be edited or removed.
                            </span>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <DashboardPagination
                page={slots.data.pagination.page}
                totalPages={slots.data.pagination.totalPages}
                totalItems={slots.data.pagination.totalItems}
                hasNextPage={slots.data.pagination.hasNextPage}
                hasPreviousPage={slots.data.pagination.hasPreviousPage}
                onChange={setPage}
                label="Slot pages"
                loading={slots.isRefreshing}
                loadingLabel="Loading slots page…"
              />
            </>
          ) : null}
        </AsyncSection>
      </div>
    </section>
  );
}
