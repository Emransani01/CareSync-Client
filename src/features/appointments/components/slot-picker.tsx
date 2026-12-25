"use client";

import { useCallback, useId, useState } from "react";
import {
  CalendarDays,
  Clock,
  Inbox,
  MapPin,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";

import { InlineLoader, LoadingState } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ApiError } from "@/lib/api/client";
import type { AppointmentDto } from "@/lib/api/appointments";
import type { OperatorListItem } from "@/lib/api/discovery";
import {
  CONSULTATION_MODES,
  fetchPublicSlots,
  publicSlotListQuerySchema,
  type ConsultationMode,
  type PublicSlot,
  type PublicSlotListQuery,
} from "@/lib/api/slots";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import {
  DHAKA_TIMEZONE,
  dhakaTimeFromDateTime,
  formatDhakaDateLabel,
  todayDhakaDateKey,
} from "@/lib/scheduling/dhaka-time";

import { BookingConfirmation } from "./booking-confirmation";
import { BookingSubmission } from "./booking-submission";

const MODE_LABELS: Record<ConsultationMode, string> = {
  online: "Online",
  in_person: "In person",
};

const SLOT_PAGE_LIMIT = 50;

/**
 * Defensive check against any response item that is not explicitly available.
 * The Server only returns future `available` slots in public discovery; held,
 * booked, cancelled, or malformed entries are never selectable in the UI.
 */
export function isSelectableSlot(slot: PublicSlot): boolean {
  return (slot.status as string) === "available";
}

function initialClinicId(operator: OperatorListItem): string {
  return operator.clinics.length === 1 ? (operator.clinics[0]?.id ?? "") : "";
}

function clinicLabel(
  clinics: OperatorListItem["clinics"],
  clinicId: string,
): string {
  const clinic = clinics.find((item) => item.id === clinicId);
  return clinic ? `${clinic.name}, ${clinic.city}` : `Clinic ID ${clinicId}`;
}

interface SlotPickerProps {
  operator: OperatorListItem;
  /** Enables authenticated appointment submission after a slot is selected. */
  enableBooking?: boolean;
}

/**
 * Public slot picker for the patient booking entry.
 *
 * Availability, mode, consultation fee, and eligibility always come from the
 * public slot API (`GET /api/v1/slots`). Selecting a slot only records a local
 * choice; it is not a reservation. When `enableBooking` is set, the selected
 * slot also shows the booking submission form.
 */
export function SlotPicker({ operator, enableBooking = false }: SlotPickerProps) {
  const dateId = useId();
  const clinicFieldId = useId();
  const modeFieldId = useId();

  const [date, setDate] = useState(() => todayDhakaDateKey());
  const [clinicId, setClinicId] = useState(() => initialClinicId(operator));
  const [mode, setMode] = useState<"" | ConsultationMode>("");
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [bookedAppointment, setBookedAppointment] =
    useState<AppointmentDto | null>(null);
  const [bookingInFlight, setBookingInFlight] = useState(false);

  const parsedQuery = publicSlotListQuerySchema.safeParse({
    operatorId: operator.id,
    ...(clinicId ? { clinicId } : {}),
    ...(mode ? { mode } : {}),
    date,
    page: 1,
    limit: SLOT_PAGE_LIMIT,
  });

  const filterIssues = parsedQuery.success ? [] : parsedQuery.error.issues;
  const dateInvalid = filterIssues.some((issue) => issue.path[0] === "date");
  const filterMessage = dateInvalid
    ? "Choose a valid calendar date."
    : (filterIssues[0]?.message ??
      "Enter a valid date before loading available slots.");

  function changeDate(nextDate: string) {
    if (bookingInFlight) {
      return;
    }
    setSelectedSlotId(null);
    setDate(nextDate);
  }

  function changeClinic(nextClinicId: string) {
    if (bookingInFlight) {
      return;
    }
    setSelectedSlotId(null);
    setClinicId(nextClinicId);
  }

  function changeMode(nextMode: string) {
    if (bookingInFlight) {
      return;
    }
    setSelectedSlotId(null);
    setMode(nextMode as "" | ConsultationMode);
  }

  function bookAnotherAppointment() {
    setSelectedSlotId(null);
    setBookedAppointment(null);
  }

  if (bookedAppointment) {
    return (
      <div className="mt-6">
        <BookingConfirmation
          appointment={bookedAppointment}
          onBookAnother={bookAnotherAppointment}
        />
      </div>
    );
  }

  return (
    <div className="mt-6">
      <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10">
            <CalendarDays aria-hidden="true" className="size-5" />
          </span>
          <div>
            <h2 className="font-heading text-lg font-bold text-slate-900">
              Find an available slot
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
              Dates and times are shown in {DHAKA_TIMEZONE} (UTC+06:00).
              Availability, consultation mode, and fees come directly from
              CareSync.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <Label htmlFor={dateId}>Date ({DHAKA_TIMEZONE})</Label>
            <Input
              id={dateId}
              type="date"
              className="mt-2"
              value={date}
              onChange={(event) => changeDate(event.target.value)}
              disabled={bookingInFlight}
              aria-invalid={dateInvalid}
              aria-describedby={dateInvalid ? `${dateId}-error` : undefined}
            />
            {dateInvalid ? (
              <p
                id={`${dateId}-error`}
                className="mt-2 text-xs font-medium text-rose-600"
              >
                Choose a valid calendar date.
              </p>
            ) : null}
          </div>

          {operator.clinics.length > 0 ? (
            <div>
              <Label htmlFor={clinicFieldId}>Clinic</Label>
              <Select
                id={clinicFieldId}
                className="mt-2"
                value={clinicId}
                onChange={(event) => changeClinic(event.target.value)}
                disabled={bookingInFlight}
              >
                <option value="">All clinics</option>
                {operator.clinics.map((clinic) => (
                  <option key={clinic.id} value={clinic.id}>
                    {clinic.name} — {clinic.city}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          <div>
            <Label htmlFor={modeFieldId}>Consultation mode</Label>
            <Select
              id={modeFieldId}
              className="mt-2"
              value={mode}
              onChange={(event) => changeMode(event.target.value)}
              disabled={bookingInFlight}
            >
              <option value="">All modes</option>
              {CONSULTATION_MODES.map((value) => (
                <option key={value} value={value}>
                  {MODE_LABELS[value]}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {!parsedQuery.success ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-left"
        >
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-amber-700"
          />
          <div>
            <p className="text-sm font-semibold text-amber-900">
              Check your filters
            </p>
            <p className="mt-1 text-sm text-amber-800">{filterMessage}</p>
          </div>
        </div>
      ) : (
        <SlotResults
          query={parsedQuery.data}
          clinics={operator.clinics}
          selectedSlotId={selectedSlotId}
          onSelectSlot={setSelectedSlotId}
          enableBooking={enableBooking}
          bookingInFlight={bookingInFlight}
          onBookingInFlightChange={setBookingInFlight}
          onBooked={setBookedAppointment}
        />
      )}

      <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
        {enableBooking ? (
          <>
            Selecting a slot only marks your choice and does not reserve it.
            Submitting the booking form sends the appointment request to
            CareSync, which checks availability again before creating the
            appointment.
          </>
        ) : (
          <>
            Selecting a slot only marks your choice on this page. It does not
            reserve the slot or create an appointment, and final availability
            will be checked again when appointment booking is available.
          </>
        )}
      </p>
    </div>
  );
}

interface SlotResultsProps {
  query: PublicSlotListQuery;
  clinics: OperatorListItem["clinics"];
  selectedSlotId: string | null;
  onSelectSlot: (slotId: string | null) => void;
  enableBooking: boolean;
  bookingInFlight: boolean;
  onBookingInFlightChange: (submitting: boolean) => void;
  onBooked: (appointment: AppointmentDto) => void;
}

function SlotResults({
  query,
  clinics,
  selectedSlotId,
  onSelectSlot,
  enableBooking,
  bookingInFlight,
  onBookingInFlightChange,
  onBooked,
}: SlotResultsProps) {
  const { operatorId, clinicId, mode, date, page, limit } = query;

  const loader = useCallback(
    (signal: AbortSignal) =>
      fetchPublicSlots(
        {
          operatorId,
          ...(clinicId ? { clinicId } : {}),
          ...(mode ? { mode } : {}),
          ...(date ? { date } : {}),
          page: page ?? 1,
          limit: limit ?? SLOT_PAGE_LIMIT,
        },
        { signal },
      ),
    [operatorId, clinicId, mode, date, page, limit],
  );
  const resource = useApiResource(loader);
  const reload = resource.reload;
  const [bookingNotice, setBookingNotice] = useState<string | null>(null);

  const selectableSlots = (resource.data?.items ?? []).filter(isSelectableSlot);
  const selectedSlot = selectedSlotId
    ? (selectableSlots.find((slot) => slot.id === selectedSlotId) ?? null)
    : null;
  const selectionLost =
    selectedSlotId !== null &&
    resource.status === "success" &&
    selectedSlot === null;

  const handleSlotSelection = (slotId: string | null) => {
    if (bookingInFlight) {
      return;
    }
    setBookingNotice(null);
    onSelectSlot(slotId);
  };

  const handleSlotUnavailable = useCallback(
    (message: string) => {
      onSelectSlot(null);
      setBookingNotice(message);
      reload();
    },
    [onSelectSlot, reload],
  );

  const conflictNotice = bookingNotice ? (
    <div
      role="alert"
      className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      {bookingNotice}
    </div>
  ) : null;

  if (resource.status === "loading" && !resource.isRefreshing) {
    return (
      <div aria-busy="true" className="mt-5">
        {conflictNotice}
        <LoadingState
          label="Loading available slots…"
          description="Checking the latest availability from CareSync."
        />
      </div>
    );
  }

  if (resource.status === "error") {
    const error = resource.error;
    const message =
      error instanceof ApiError && error.code === "VALIDATION_ERROR"
        ? "Check the selected date and filters, then try again."
        : errorMessageFor(error);
    return (
      <div className="mt-5">
        {conflictNotice}
        <div
          role="alert"
          className="flex flex-col items-center rounded-2xl border border-rose-200 bg-rose-50/60 px-5 py-8 text-center"
        >
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-white text-rose-600 ring-1 ring-rose-600/10">
            <TriangleAlert aria-hidden="true" className="size-6" />
          </span>
          <h2 className="mt-4 font-heading text-lg font-bold text-slate-900">
            Unable to load available slots
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-600">{message}</p>
          <Button className="mt-5" variant="outline" onClick={reload}>
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const data = resource.data;
  if (!data) {
    return null;
  }

  return (
    <div className="mt-5" aria-busy={resource.isRefreshing || undefined}>
      {conflictNotice}
      {resource.isRefreshing ? (
        <div className="mb-4 flex justify-end">
          <InlineLoader label="Loading available slots…" />
        </div>
      ) : null}
      {selectionLost ? (
        <div
          role="status"
          className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          The previously selected slot is no longer available. Please choose
          another available slot.
        </div>
      ) : null}

      {selectedSlot ? (
        <>
          <div
            aria-live="polite"
            className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge variant="soft">Selected slot</Badge>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => handleSlotSelection(null)}
                disabled={bookingInFlight}
              >
                Clear selection
              </Button>
            </div>
            <p className="mt-3 font-heading text-lg font-bold text-slate-900">
              {formatDhakaDateLabel(selectedSlot.dateDhaka)}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Start
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                  {dhakaTimeFromDateTime(selectedSlot.startsAtDhaka)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  End
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                  {dhakaTimeFromDateTime(selectedSlot.endsAtDhaka)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Mode
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                  {MODE_LABELS[selectedSlot.mode]}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Consultation fee
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                  {selectedSlot.fee.display}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              This selection is not a reservation. No appointment has been
              created.
            </p>
          </div>
          {enableBooking ? (
            <BookingSubmission
              key={selectedSlot.id}
              slot={selectedSlot}
              onBooked={onBooked}
              onSlotUnavailable={handleSlotUnavailable}
              onSubmittingChange={onBookingInFlightChange}
            />
          ) : null}
        </>
      ) : null}

      {selectableSlots.length === 0 ? (
        <div
          role="status"
          className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center"
        >
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <Inbox aria-hidden="true" className="size-6" />
          </span>
          <p className="mt-4 font-heading text-lg font-bold text-slate-800">
            No available slots
          </p>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            There are no future available slots for{" "}
            {date ? formatDhakaDateLabel(date) : "the selected date"} matching
            these filters. Try another date, clinic, or mode.
          </p>
        </div>
      ) : (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-lg font-bold text-slate-900">
                Available slots
              </h2>
              <p className="text-xs text-slate-500">
                {data.pagination.totalItems} available
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={reload}
              disabled={bookingInFlight}
              loading={resource.isRefreshing}
            >
              <RefreshCw aria-hidden="true" />
              Refresh availability
            </Button>
          </div>
          <ul className="mt-3 grid gap-3">
            {selectableSlots.map((slot) => {
              const selected = slot.id === selectedSlotId;
              const startTime = dhakaTimeFromDateTime(slot.startsAtDhaka);
              const endTime = dhakaTimeFromDateTime(slot.endsAtDhaka);
              const dateLabel = formatDhakaDateLabel(slot.dateDhaka);
              const modeLabel = MODE_LABELS[slot.mode];
              const clinic = clinicLabel(clinics, slot.clinicId);
              return (
                <li key={slot.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    aria-label={`${dateLabel} ${selected ? "selected" : "select slot"} Start ${startTime} End ${endTime} Mode ${modeLabel} Consultation fee ${slot.fee.display} ${clinic}`}
                    disabled={bookingInFlight}
                    onClick={() => {
                      if (isSelectableSlot(slot)) {
                        handleSlotSelection(slot.id);
                      }
                    }}
                    className={
                      (selected
                        ? "w-full rounded-2xl border-2 border-emerald-500 bg-emerald-50/50 p-4 text-left transition-colors focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
                        : "w-full rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/30 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none") +
                      " disabled:cursor-not-allowed disabled:opacity-60"
                    }
                  >
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <CalendarDays
                          aria-hidden="true"
                          className="size-4 text-slate-400"
                        />
                        {dateLabel}
                      </span>
                      <Badge variant={selected ? "soft" : "outline"}>
                        {selected ? "Selected" : "Select slot"}
                      </Badge>
                    </span>

                    <span className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <span>
                        <span className="block text-xs font-semibold tracking-wide text-slate-500 uppercase">
                          Start
                        </span>
                        <span className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                          <Clock
                            aria-hidden="true"
                            className="size-3.5 text-slate-400"
                          />
                          {startTime || "—"}
                        </span>
                      </span>
                      <span>
                        <span className="block text-xs font-semibold tracking-wide text-slate-500 uppercase">
                          End
                        </span>
                        <span className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                          <Clock
                            aria-hidden="true"
                            className="size-3.5 text-slate-400"
                          />
                          {endTime || "—"}
                        </span>
                      </span>
                      <span>
                        <span className="block text-xs font-semibold tracking-wide text-slate-500 uppercase">
                          Mode
                        </span>
                        <span className="mt-0.5 block text-sm font-semibold text-slate-900">
                          {modeLabel}
                        </span>
                      </span>
                      <span>
                        <span className="block text-xs font-semibold tracking-wide text-slate-500 uppercase">
                          Consultation fee
                        </span>
                        <span className="mt-0.5 block text-sm font-semibold text-slate-900">
                          {slot.fee.display}
                        </span>
                      </span>
                    </span>

                    <span className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                      <MapPin
                        aria-hidden="true"
                        className="size-3.5 shrink-0"
                      />
                      {clinic}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {data.pagination.hasNextPage ? (
            <p
              role="status"
              className="mt-4 rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600"
            >
              Showing the first {data.items.length} of{" "}
              {data.pagination.totalItems} available slots. Narrow the clinic
              or mode filters to see more.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
