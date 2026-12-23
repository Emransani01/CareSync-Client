import { describe, expect, it } from "vitest";

import { parseBookingOperatorId } from "@/lib/booking/booking-context";

const OPERATOR_ID = "680000000000000000000401";

function params(query: string): URLSearchParams {
  return new URLSearchParams(query);
}

describe("booking operator context", () => {
  it("accepts a valid ObjectId operatorId", () => {
    expect(parseBookingOperatorId(params(`operatorId=${OPERATOR_ID}`))).toBe(
      OPERATOR_ID,
    );
    expect(
      parseBookingOperatorId(params(`operatorId=${OPERATOR_ID.toUpperCase()}`)),
    ).toBe(OPERATOR_ID.toUpperCase());
  });

  it("trims surrounding whitespace from a valid operatorId", () => {
    expect(
      parseBookingOperatorId(params(`operatorId=%20${OPERATOR_ID}%20`)),
    ).toBe(OPERATOR_ID);
  });

  it("rejects missing or malformed operatorIds", () => {
    for (const query of [
      "",
      "operatorId=",
      "operatorId=not-an-id",
      "operatorId=68000000000000000000040",
      "operatorId=6800000000000000000004010",
      "operatorId=68000000000000000000040g",
      "operatorId=%20%20",
    ]) {
      expect(parseBookingOperatorId(params(query))).toBeNull();
    }
  });
});
