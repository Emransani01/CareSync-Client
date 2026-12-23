import { z } from "zod";

import {
  getPasswordPolicyIssues,
  PASSWORD_MAX_LENGTH,
} from "./password";

/** Mirrors the Server's ObjectId hex validation. */
export const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.username === "" &&
      url.password === ""
    );
  } catch {
    return false;
  }
}

const emailField = z
  .string()
  .trim()
  .min(1, "Email is required.")
  .max(254, "Email address is too long.")
  .email("Enter a valid email address.")
  .transform((value) => value.toLowerCase());

const nameField = z
  .string()
  .trim()
  .min(1, "Name is required.")
  .max(120, "Name is too long.");

const passwordField = z
  .string()
  .max(PASSWORD_MAX_LENGTH, "Password is too long.")
  .superRefine((value, context) => {
    for (const issue of getPasswordPolicyIssues(value)) {
      context.addIssue({ code: "custom", message: issue });
    }
  });

const confirmPasswordField = z
  .string()
  .min(1, "Confirm your password.");

const avatarUrlField = z
  .string()
  .trim()
  .max(2048, "Profile image URL is too long.")
  .refine(
    (value) => value.length === 0 || isValidHttpUrl(value),
    "Enter a valid http(s) image URL without credentials.",
  )
  .transform((value) => (value.length > 0 ? value : undefined));

export const loginFormSchema = z
  .object({
    email: emailField,
    password: z
      .string()
      .min(1, "Password is required.")
      .max(PASSWORD_MAX_LENGTH, "Password is too long."),
  })
  .strict();

const registrationBase = {
  name: nameField,
  email: emailField,
  password: passwordField,
  confirmPassword: confirmPasswordField,
  avatarUrl: avatarUrlField,
};

function passwordsMatch(value: {
  password: string;
  confirmPassword: string;
}): boolean {
  return value.password === value.confirmPassword;
}

const passwordMismatch = {
  path: ["confirmPassword"],
  message: "Passwords do not match.",
};

export const patientRegistrationFormSchema = z
  .object(registrationBase)
  .strict()
  .refine(passwordsMatch, passwordMismatch);

const qualificationsField = z
  .string()
  .trim()
  .max(2000, "Qualifications are too long.")
  .optional()
  .transform((value) => {
    const text = value ?? "";
    return text.length === 0
      ? []
      : text
          .split(",")
          .map((item) => item.trim())
          .filter((item) => item.length > 0);
  })
  .pipe(
    z
      .array(z.string().min(1).max(200))
      .max(20, "At most 20 qualifications are allowed.")
      .refine(
        (value) => new Set(value).size === value.length,
        "Qualifications must not contain duplicates.",
      ),
  );

const experienceYearsField = z
  .string()
  .trim()
  .optional()
  .refine(
    (value) =>
      value === undefined || value.length === 0 || /^\d+$/.test(value),
    "Years of experience must be a whole number.",
  )
  .transform((value) =>
    value === undefined || value.length === 0 ? undefined : Number(value),
  )
  .pipe(
    z
      .number()
      .int()
      .min(0, "Years of experience must not be negative.")
      .max(80, "Years of experience must be at most 80.")
      .optional(),
  );

const bioField = z
  .string()
  .trim()
  .max(2000, "Bio is too long.")
  .optional()
  .transform((value) =>
    value !== undefined && value.length > 0 ? value : undefined,
  );

export const operatorRegistrationFormSchema = z
  .object({
    ...registrationBase,
    licenseNumber: z
      .string()
      .trim()
      .min(1, "License number is required.")
      .max(100, "License number is too long."),
    departmentId: z
      .string()
      .trim()
      .regex(OBJECT_ID_PATTERN, "Select a department."),
    qualifications: qualificationsField,
    experienceYears: experienceYearsField,
    bio: bioField,
  })
  .strict()
  .refine(passwordsMatch, passwordMismatch);

export type LoginFormInput = z.infer<typeof loginFormSchema>;
export type PatientRegistrationFormInput = z.infer<
  typeof patientRegistrationFormSchema
>;
export type OperatorRegistrationFormInput = z.infer<
  typeof operatorRegistrationFormSchema
>;
