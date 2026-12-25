import { beforeEach, describe, expect, it } from "vitest";

import {
  checkoutSessionMatches,
  clearCheckoutContext,
  readCheckoutContext,
  storeCheckoutContext,
} from "@/features/payments/checkout-context";

beforeEach(() => {
  window.sessionStorage.clear();
});

describe("checkout context", () => {
  it("round-trips the Server checkout identifiers", () => {
    expect(readCheckoutContext()).toBeNull();
    storeCheckoutContext({
      paymentId: "680000000000000000000101",
      appointmentId: "680000000000000000000201",
      sessionId: "cs_test_synthetic",
    });
    expect(readCheckoutContext()).toMatchObject({
      paymentId: "680000000000000000000101",
      appointmentId: "680000000000000000000201",
      sessionId: "cs_test_synthetic",
    });
    expect(readCheckoutContext()?.createdAt).toEqual(expect.any(String));
  });

  it("ignores malformed or incomplete stored values", () => {
    window.sessionStorage.setItem("caresync:checkout", "not-json");
    expect(readCheckoutContext()).toBeNull();

    window.sessionStorage.setItem(
      "caresync:checkout",
      JSON.stringify({ paymentId: "only-payment" }),
    );
    expect(readCheckoutContext()).toBeNull();
  });

  it("ignores stored values with invalid identifiers, timestamps, or extra fields", () => {
    const valid = {
      paymentId: "680000000000000000000101",
      appointmentId: "680000000000000000000201",
      sessionId: "cs_test_synthetic",
      createdAt: "2026-09-10T08:00:00.000Z",
    };
    for (const invalid of [
      { ...valid, paymentId: "payment" },
      { ...valid, appointmentId: "not-an-object-id" },
      { ...valid, sessionId: "not-a-session" },
      { ...valid, createdAt: "not-a-date" },
      { ...valid, extra: "field" },
    ]) {
      window.sessionStorage.setItem(
        "caresync:checkout",
        JSON.stringify(invalid),
      );
      expect(readCheckoutContext()).toBeNull();
    }
  });

  it("refuses to store invalid checkout identifiers or session ids", () => {
    storeCheckoutContext({
      paymentId: "payment",
      appointmentId: "680000000000000000000201",
    });
    expect(readCheckoutContext()).toBeNull();

    storeCheckoutContext({
      paymentId: "680000000000000000000101",
      appointmentId: "680000000000000000000201",
      sessionId: "cs_test_ok;alert(1)",
    });
    expect(readCheckoutContext()).toBeNull();
  });

  it("clears the stored checkout", () => {
    storeCheckoutContext({
      paymentId: "payment",
      appointmentId: "appointment",
    });
    clearCheckoutContext();
    expect(readCheckoutContext()).toBeNull();
  });

  it("matches only the Stripe session that started this checkout", () => {
    const context = {
      paymentId: "payment",
      appointmentId: "appointment",
      sessionId: "cs_test_expected",
      createdAt: "2026-09-10T08:00:00.000Z",
    };
    expect(checkoutSessionMatches(context, "cs_test_expected")).toBe(true);
    expect(checkoutSessionMatches(context, null)).toBe(true);
    expect(checkoutSessionMatches(context, "cs_test_other")).toBe(false);
    expect(
      checkoutSessionMatches({ ...context, sessionId: undefined }, "any"),
    ).toBe(true);
  });
});
