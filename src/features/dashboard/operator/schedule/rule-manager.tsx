"use client";

import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { OperatorOwnProfile } from "@/lib/api/operator-profile";
import {
  createMyAvailabilityRule,
  deactivateMyAvailabilityRule,
  type AvailabilityRule,
  type ConsultationMode,
} from "@/lib/api/scheduling";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { timeToMinuteOfDay } from "@/lib/scheduling/dhaka-time";
import { ConfirmButton } from "../../components/confirm-button";

export const DAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

interface RuleManagerProps {
  profile: OperatorOwnProfile;
  rules: AvailabilityRule[];
  onChanged: () => void;
}

/** Availability windows that slots are generated from. */
export function RuleManager({ profile, rules, onChanged }: RuleManagerProps) {
  const authorized = useAuthorizedRequest();
  const [pending, setPending] = useState(false);
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const deactivatingRef = useRef(false);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    const clinicId = String(formData.get("clinicId") ?? "");
    const mode = String(formData.get("mode") ?? "online") as ConsultationMode;
    const startMinute = timeToMinuteOfDay(
      String(formData.get("startTime") ?? ""),
    );
    const endMinute = timeToMinuteOfDay(String(formData.get("endTime") ?? ""));
    const slotDurationMinutes = Number(
      formData.get("slotDurationMinutes") ?? "",
    );

    if (!clinicId) {
      setError("Select one of your associated clinics.");
      return;
    }
    if (startMinute === null || endMinute === null) {
      setError("Enter valid start and end times.");
      return;
    }
    if (endMinute <= startMinute) {
      setError("End time must be later than start time.");
      return;
    }
    if (
      !Number.isInteger(slotDurationMinutes) ||
      slotDurationMinutes < 5 ||
      slotDurationMinutes > 480 ||
      slotDurationMinutes > endMinute - startMinute
    ) {
      setError(
        "Slot duration must be 5-480 minutes and fit inside the window.",
      );
      return;
    }

    submittingRef.current = true;
    setPending(true);
    setError(null);
    try {
      await authorized((token) =>
        createMyAvailabilityRule(
          {
            clinicId,
            ...(profile.department
              ? { departmentId: profile.department.id }
              : {}),
            dayOfWeek: Number(formData.get("dayOfWeek") ?? 1),
            startMinute,
            endMinute,
            slotDurationMinutes,
            timezone: "Asia/Dhaka",
            mode,
          },
          token,
        ),
      );
      toast.success("Availability window created");
      form.reset();
      onChanged();
    } catch (caught) {
      const message = errorMessageFor(caught);
      setError(message);
      toast.error("Availability window could not be created", {
        description: message,
      });
    } finally {
      submittingRef.current = false;
      setPending(false);
    }
  };

  const handleDeactivate = async (ruleId: string) => {
    if (deactivatingRef.current) {
      return;
    }
    deactivatingRef.current = true;
    setDeactivatingId(ruleId);
    try {
      await authorized((token) =>
        deactivateMyAvailabilityRule(ruleId, token),
      );
      toast.success("Availability window deactivated");
      onChanged();
    } catch (caught) {
      toast.error("Availability window could not be deactivated", {
        description: errorMessageFor(caught),
      });
    } finally {
      deactivatingRef.current = false;
      setDeactivatingId(null);
    }
  };

  return (
    <section
      aria-labelledby="availability-rules-heading"
      className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="availability-rules-heading"
            className="font-heading text-lg font-bold text-slate-900"
          >
            Availability windows
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Define when you accept consultations. Slots must align with an
            active window&apos;s time grid.
          </p>
        </div>
        <Badge variant="outline">{rules.length} windows</Badge>
      </div>

      {profile.clinics.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          No clinic is associated with your profile yet. A clinic association
          is required before you can create availability windows.
        </p>
      ) : (
        <form
          noValidate
          onSubmit={(event) => void handleCreate(event)}
          className="mt-5 grid gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-2"
        >
          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 sm:col-span-2"
            >
              {error}
            </p>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="rule-clinic">Clinic</Label>
            <Select id="rule-clinic" name="clinicId" defaultValue="">
              <option value="">Select clinic</option>
              {profile.clinics.map((clinic) => (
                <option key={clinic.id} value={clinic.id}>
                  {clinic.name} · {clinic.city}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rule-mode">Consultation mode</Label>
            <Select id="rule-mode" name="mode" defaultValue="online">
              <option value="online">Online</option>
              <option value="in_person">In person</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rule-day">Day of week</Label>
            <Select id="rule-day" name="dayOfWeek" defaultValue="1">
              {DAY_LABELS.map((label, index) => (
                <option key={label} value={index}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rule-duration">Slot duration (minutes)</Label>
            <Input
              id="rule-duration"
              name="slotDurationMinutes"
              type="number"
              min={5}
              max={480}
              step={5}
              defaultValue={30}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rule-start">Start time</Label>
            <Input
              id="rule-start"
              name="startTime"
              type="time"
              defaultValue="09:00"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rule-end">End time</Label>
            <Input
              id="rule-end"
              name="endTime"
              type="time"
              defaultValue="12:00"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" loading={pending}>
              {pending ? "Creating…" : "Create availability window"}
            </Button>
          </div>
        </form>
      )}

      {rules.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-500">
          No availability windows yet.
        </p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {rules.map((rule) => {
            const clinic = profile.clinics.find(
              (item) => item.id === rule.clinicId,
            );
            return (
              <li
                key={rule.id}
                className="rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {DAY_LABELS[rule.dayOfWeek] ?? `Day ${rule.dayOfWeek}`} ·{" "}
                      {rule.startTime}–{rule.endTime}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {rule.mode === "online" ? "Online" : "In person"} ·{" "}
                      {rule.slotDurationMinutes} min slots ·{" "}
                      {clinic?.name ?? "Associated clinic"}
                    </p>
                  </div>
                  <Badge variant={rule.active ? "soft" : "outline"}>
                    {rule.active ? "Active" : "Inactive"}
                  </Badge>
                </div>
                {rule.active ? (
                  <div className="mt-3">
                    <ConfirmButton
                      label="Deactivate"
                      confirmLabel="Deactivate window"
                      description="Existing slots stay, but no new aligned slots can use this window."
                      variant="outline"
                      loading={deactivatingId === rule.id}
                      onConfirm={() => void handleDeactivate(rule.id)}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
