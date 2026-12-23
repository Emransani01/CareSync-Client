import { OBJECT_ID_PATTERN } from "@/lib/auth/schemas";

interface SearchParamsLike {
  get(name: string): string | null;
}

/**
 * Reads and validates the specialist selected for a patient booking.
 * Mirrors the Server ObjectId hex validation and returns null for missing or
 * malformed values so callers can show a safe recovery state.
 */
export function parseBookingOperatorId(
  params: SearchParamsLike,
): string | null {
  const raw = params.get("operatorId");
  if (!raw) {
    return null;
  }
  const operatorId = raw.trim();
  return OBJECT_ID_PATTERN.test(operatorId) ? operatorId : null;
}
