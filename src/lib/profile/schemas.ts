import { z } from "zod";

import { isValidHttpUrl } from "@/lib/auth/schemas";

/**
 * Mirror of the Server's User profile limits and validators
 * (server/src/models/User.model.ts + validation/profile.schemas.ts).
 */
export const PROFILE_PHONE_MAX_LENGTH = 30;
export const PROFILE_BIO_MAX_LENGTH = 1000;
export const PROFILE_AVATAR_URL_MAX_LENGTH = 2048;

export function isValidUserPhone(value: string): boolean {
  if (value.length === 0 || value.length > PROFILE_PHONE_MAX_LENGTH) {
    return false;
  }
  if (!/^\+?[0-9()\-\s]+$/.test(value)) {
    return false;
  }
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export const profileFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required.")
      .max(120, "Name is too long."),
    phone: z
      .string()
      .trim()
      .max(PROFILE_PHONE_MAX_LENGTH, "Phone number is too long.")
      .refine(
        (value) => value.length === 0 || isValidUserPhone(value),
        "Enter a valid phone number with 7–15 digits.",
      ),
    bio: z
      .string()
      .trim()
      .max(
        PROFILE_BIO_MAX_LENGTH,
        `Bio must be at most ${PROFILE_BIO_MAX_LENGTH} characters.`,
      ),
    avatarUrl: z
      .string()
      .trim()
      .max(
        PROFILE_AVATAR_URL_MAX_LENGTH,
        "Profile image URL is too long.",
      )
      .refine(
        (value) => value.length === 0 || isValidHttpUrl(value),
        "Enter a valid http(s) image URL without credentials.",
      ),
  })
  .strict();

export type ProfileFormInput = z.infer<typeof profileFormSchema>;
