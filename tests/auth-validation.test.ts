import { describe, expect, it } from "vitest";

import {
  getPasswordPolicyIssues,
  isValidPassword,
} from "@/lib/auth/password";
import {
  loginFormSchema,
  operatorRegistrationFormSchema,
  patientRegistrationFormSchema,
} from "@/lib/auth/schemas";

const VALID_PASSWORD = "Synthetic-Password1!";

function issuePaths(result: {
  success: boolean;
  error?: { issues: Array<{ path: PropertyKey[] }> };
}): string[] {
  if (result.success || !result.error) {
    return [];
  }
  return result.error.issues.map((issue) => issue.path.map(String).join("."));
}

describe("password policy", () => {
  it("matches the Server policy", () => {
    expect(getPasswordPolicyIssues(VALID_PASSWORD)).toEqual([]);
    expect(isValidPassword(VALID_PASSWORD)).toBe(true);

    const cases: Array<[string, RegExp]> = [
      ["Short1!", /at least 8/],
      ["lowercase1!", /uppercase/],
      ["UPPERCASE1!", /lowercase/],
      ["NoSymbol1", /symbol/],
      [`Aa1!${"x".repeat(253)}`, /at most 256/],
    ];
    for (const [password, expected] of cases) {
      const issues = getPasswordPolicyIssues(password);
      expect(issues.join(" ")).toMatch(expected);
      expect(isValidPassword(password)).toBe(false);
    }
  });
});

describe("auth form schemas", () => {
  it("normalizes login email and rejects invalid credentials", () => {
    const parsed = loginFormSchema.safeParse({
      email: "  Patient@Example.COM ",
      password: "anything",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("patient@example.com");
    }

    expect(
      issuePaths(loginFormSchema.safeParse({ email: "not-an-email", password: "x" })),
    ).toContain("email");
    expect(
      issuePaths(loginFormSchema.safeParse({ email: "a@b.test", password: "" })),
    ).toContain("password");
    expect(
      loginFormSchema.safeParse({
        email: "a@b.test",
        password: "x",
        role: "admin",
      }).success,
    ).toBe(false);
  });

  it("validates patient registration and optional avatar URL", () => {
    const valid = patientRegistrationFormSchema.safeParse({
      name: " Synthetic Patient ",
      email: " Patient@Example.com ",
      password: VALID_PASSWORD,
      confirmPassword: VALID_PASSWORD,
      avatarUrl: "",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.name).toBe("Synthetic Patient");
      expect(valid.data.email).toBe("patient@example.com");
      expect(valid.data.avatarUrl).toBeUndefined();
    }

    expect(
      patientRegistrationFormSchema.safeParse({
        name: "Synthetic Patient",
        email: "patient@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        avatarUrl: "https://images.example.test/avatar.png",
      }).success,
    ).toBe(true);

    for (const avatarUrl of [
      "javascript:alert(1)",
      "https://user:pass@images.example.test/avatar.png",
      "not-a-url",
    ]) {
      expect(
        issuePaths(
          patientRegistrationFormSchema.safeParse({
            name: "Synthetic Patient",
            email: "patient@example.com",
            password: VALID_PASSWORD,
            confirmPassword: VALID_PASSWORD,
            avatarUrl,
          }),
        ),
      ).toContain("avatarUrl");
    }

    expect(
      issuePaths(
        patientRegistrationFormSchema.safeParse({
          name: "Synthetic Patient",
          email: "patient@example.com",
          password: VALID_PASSWORD,
          confirmPassword: "Different-Password1!",
          avatarUrl: "",
        }),
      ),
    ).toContain("confirmPassword");

    expect(
      issuePaths(
        patientRegistrationFormSchema.safeParse({
          name: "Synthetic Patient",
          email: "patient@example.com",
          password: "weak",
          confirmPassword: "weak",
          avatarUrl: "",
        }),
      ),
    ).toContain("password");

    expect(
      patientRegistrationFormSchema.safeParse({
        name: "Synthetic Patient",
        email: "patient@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        role: "admin",
      }).success,
    ).toBe(false);
  });

  it("requires operator license and a real department id", () => {
    const base = {
      name: "Synthetic Operator",
      email: "operator@example.com",
      password: VALID_PASSWORD,
      confirmPassword: VALID_PASSWORD,
      avatarUrl: "",
      licenseNumber: "BMDC-12345",
      departmentId: "670000000000000000000001",
    };
    expect(operatorRegistrationFormSchema.safeParse(base).success).toBe(true);

    expect(
      issuePaths(
        operatorRegistrationFormSchema.safeParse({
          ...base,
          licenseNumber: "",
        }),
      ),
    ).toContain("licenseNumber");
    expect(
      issuePaths(
        operatorRegistrationFormSchema.safeParse({
          ...base,
          departmentId: "not-an-id",
        }),
      ),
    ).toContain("departmentId");
    expect(
      operatorRegistrationFormSchema.safeParse({
        ...base,
        clinicIds: [],
      }).success,
    ).toBe(false);
  });
});
