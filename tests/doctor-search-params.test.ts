import { describe, expect, it } from "vitest";

import {
  buildDoctorSearchQuery,
  DEFAULT_DOCTOR_SEARCH,
  parseDoctorSearchParams,
  poishaToTakaInput,
  takaToPoisha,
} from "@/lib/doctors/search-params";

function params(query: string): URLSearchParams {
  return new URLSearchParams(query);
}

describe("doctor search params", () => {
  it("returns defaults for an empty query", () => {
    expect(parseDoctorSearchParams(params(""))).toEqual(
      DEFAULT_DOCTOR_SEARCH,
    );
  });

  it("parses valid filters", () => {
    expect(
      parseDoctorSearchParams(
        params(
          "q=heart&departmentId=670000000000000000000001&minFee=50000&maxFee=200000&city=Dhaka&division=dhaka&district=dhaka&sort=experienceYears&order=desc&page=3",
        ),
      ),
    ).toEqual({
      q: "heart",
      departmentId: "670000000000000000000001",
      minFeePoisha: 50_000,
      maxFeePoisha: 200_000,
      city: "Dhaka",
      division: "dhaka",
      district: "dhaka",
      sort: "experienceYears",
      order: "desc",
      page: 3,
    });
  });

  it("parses division-only and district-only filters", () => {
    expect(
      parseDoctorSearchParams(params("division=khulna")),
    ).toMatchObject({ division: "khulna", district: "" });
    expect(
      parseDoctorSearchParams(params("district=khulna")),
    ).toMatchObject({ division: "", district: "khulna" });
  });

  it("ignores invalid values", () => {
    expect(
      parseDoctorSearchParams(
        params("minFee=-1&maxFee=abc&sort=fee&order=sideways&page=0"),
      ),
    ).toEqual(DEFAULT_DOCTOR_SEARCH);
  });

  it("serializes only non-default values and round-trips", () => {
    expect(buildDoctorSearchQuery(DEFAULT_DOCTOR_SEARCH)).toBe("");
    const filtered = {
      q: "skin",
      departmentId: "670000000000000000000002",
      minFeePoisha: 10_000,
      maxFeePoisha: 90_000,
      city: "Chattogram",
      division: "chattogram",
      district: "chattogram",
      sort: "createdAt" as const,
      order: "desc" as const,
      page: 2,
    };
    const query = buildDoctorSearchQuery(filtered);
    expect(query).toContain("q=skin");
    expect(query).toContain("minFee=10000");
    expect(query).toContain("division=chattogram");
    expect(query).toContain("district=chattogram");
    expect(query).toContain("sort=createdAt");
    expect(query).toContain("order=desc");
    expect(query).toContain("page=2");
    expect(parseDoctorSearchParams(params(query))).toEqual(filtered);
  });

  it("converts taka inputs to integer poisha", () => {
    expect(takaToPoisha("")).toBeUndefined();
    expect(takaToPoisha("0")).toBe(0);
    expect(takaToPoisha("1500.5")).toBe(150_050);
    expect(takaToPoisha("-5")).toBeUndefined();
    expect(takaToPoisha("abc")).toBeUndefined();
    expect(poishaToTakaInput(undefined)).toBe("");
    expect(poishaToTakaInput(150_050)).toBe("1500.5");
  });
});
