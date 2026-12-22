import { describe, expect, it } from "vitest";

import {
  isValidUserPhone,
  profileFormSchema,
} from "@/lib/profile/schemas";

const VALID = {
  name: "Synthetic Patient",
  phone: "",
  bio: "",
  avatarUrl: "",
};

describe("profile form schema", () => {
  it("accepts empty optional fields", () => {
    expect(profileFormSchema.safeParse(VALID).success).toBe(true);
    expect(
      profileFormSchema.safeParse({
        ...VALID,
        phone: "+880 1700-000000",
        bio: "Synthetic bio",
        avatarUrl: "https://images.example.test/avatar.png",
      }).success,
    ).toBe(true);
  });

  it("validates phone numbers with the Server rules", () => {
    for (const phone of [
      "+8801700000000",
      "01700-000000",
      "(880) 1700 000000",
    ]) {
      expect(isValidUserPhone(phone)).toBe(true);
    }
    for (const phone of ["", "123", "abcdefgh", "1".repeat(16), "+".repeat(31)]) {
      expect(isValidUserPhone(phone)).toBe(false);
    }
    expect(
      profileFormSchema.safeParse({ ...VALID, phone: "123" }).success,
    ).toBe(false);
  });

  it("rejects invalid names, long bios, and unsafe avatar URLs", () => {
    for (const payload of [
      { ...VALID, name: "" },
      { ...VALID, name: "x".repeat(121) },
      { ...VALID, bio: "x".repeat(1001) },
      { ...VALID, avatarUrl: "javascript:alert(1)" },
      { ...VALID, avatarUrl: "https://user:pass@images.example.test/a.png" },
      { ...VALID, avatarUrl: "not-a-url" },
      { ...VALID, role: "admin" },
    ]) {
      expect(profileFormSchema.safeParse(payload).success).toBe(false);
    }
  });
});
