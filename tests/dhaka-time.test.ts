import { describe, expect, it } from "vitest";

import {
  addMinutesToTime,
  dhakaDateTimeToIso,
  dhakaTimeFromDateTime,
  formatDhakaDateLabel,
  isoToDhakaDateTime,
  isValidDateKey,
  timeToMinuteOfDay,
  todayDhakaDateKey,
} from "@/lib/scheduling/dhaka-time";

describe("Dhaka time conversion", () => {
  it("converts Dhaka local date/time to UTC (UTC+6, no DST)", () => {
    expect(dhakaDateTimeToIso("2026-08-03", "09:00")).toBe(
      "2026-08-03T03:00:00.000Z",
    );
    expect(dhakaDateTimeToIso("2026-12-31", "23:30")).toBe(
      "2026-12-31T17:30:00.000Z",
    );
  });

  it("round-trips ISO instants back to Dhaka date/time", () => {
    expect(isoToDhakaDateTime("2026-08-03T03:00:00.000Z")).toEqual({
      date: "2026-08-03",
      time: "09:00",
    });
    expect(isoToDhakaDateTime("2027-01-01T17:30:00.000Z")).toEqual({
      date: "2027-01-01",
      time: "23:30",
    });
  });

  it("rejects invalid calendar dates and times", () => {
    expect(dhakaDateTimeToIso("2026-02-31", "09:00")).toBeNull();
    expect(dhakaDateTimeToIso("2026-08-03", "24:00")).toBeNull();
    expect(dhakaDateTimeToIso("03-08-2026", "09:00")).toBeNull();
    expect(dhakaDateTimeToIso("2026-08-03", "9:00")).toBeNull();
    expect(isoToDhakaDateTime("not-a-date")).toEqual({ date: "", time: "" });
  });

  it("adds minutes with day wrapping and parses minute-of-day", () => {
    expect(addMinutesToTime("09:00", 30)).toBe("09:30");
    expect(addMinutesToTime("23:45", 30)).toBe("00:15");
    expect(addMinutesToTime("00:15", -30)).toBe("23:45");
    expect(timeToMinuteOfDay("09:30")).toBe(570);
    expect(timeToMinuteOfDay("24:00")).toBeNull();
    expect(timeToMinuteOfDay("bad")).toBeNull();
  });

  it("validates calendar date keys and computes the Dhaka day from an instant", () => {
    expect(isValidDateKey("2026-08-03")).toBe(true);
    expect(isValidDateKey("2028-02-29")).toBe(true);
    expect(isValidDateKey("2026-02-29")).toBe(false);
    expect(isValidDateKey("2026-02-31")).toBe(false);
    expect(isValidDateKey("2026-8-3")).toBe(false);
    expect(isValidDateKey("")).toBe(false);

    // 18:30 UTC is already 00:30 on the next calendar day in Dhaka.
    expect(todayDhakaDateKey(new Date("2026-08-03T18:30:00.000Z"))).toBe(
      "2026-08-04",
    );
    expect(
      todayDhakaDateKey(new Date("2026-08-03T17:59:59.999Z")),
    ).toBe("2026-08-03");
  });

  it("reads Dhaka start/end times and dates directly from Server presentation fields", () => {
    expect(dhakaTimeFromDateTime("2026-08-03T09:00:00+06:00")).toBe(
      "09:00",
    );
    expect(dhakaTimeFromDateTime("2026-08-03T09:30:00+06:00")).toBe(
      "09:30",
    );
    expect(dhakaTimeFromDateTime("2026-08-03T23:45:00+06:00")).toBe(
      "23:45",
    );
    expect(dhakaTimeFromDateTime("not-a-timestamp")).toBe("");
    expect(dhakaTimeFromDateTime("2026-08-03T24:00:00+06:00")).toBe("");

    expect(formatDhakaDateLabel("2026-08-03")).toBe("Mon, 3 Aug 2026");
    expect(formatDhakaDateLabel("2026-12-31")).toBe("Thu, 31 Dec 2026");
    expect(formatDhakaDateLabel("not-a-date")).toBe("not-a-date");
  });
});
