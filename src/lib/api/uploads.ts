import { z } from "zod";

import { apiRequest } from "./client";

/**
 * Profile image upload contract (server/src/routes/uploads.routes.ts).
 * The image is validated by magic bytes and size on the Server, uploaded with
 * a server-only ImgBB key, and returned as a public URL. The API key never
 * reaches the browser.
 */

export const PROFILE_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type ProfileImageMimeType = (typeof PROFILE_IMAGE_MIME_TYPES)[number];

export const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

const profileImageResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ avatarUrl: z.string() }),
});

export async function uploadProfileImage(
  input: { mimeType: ProfileImageMimeType; contentBase64: string },
  accessToken: string,
  options: { signal?: AbortSignal } = {},
): Promise<string> {
  const response = await apiRequest("/uploads/profile-image", {
    method: "POST",
    body: input,
    schema: profileImageResponseSchema,
    headers: { authorization: `Bearer ${accessToken}` },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return response.data.avatarUrl;
}
