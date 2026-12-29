export const DOCTOR_PAGE_SIZE = 12;

export const DOCTOR_SORT_FIELDS = [
  "name",
  "experienceYears",
  "createdAt",
] as const;
export type DoctorSortField = (typeof DOCTOR_SORT_FIELDS)[number];

export const DOCTOR_SORT_LABELS: Record<DoctorSortField, string> = {
  name: "Name",
  experienceYears: "Experience",
  createdAt: "Newest",
};

export type DoctorSortOrder = "asc" | "desc";

export interface DoctorSearchParams {
  q: string;
  departmentId: string;
  minFeePoisha?: number;
  maxFeePoisha?: number;
  city: string;
  division: string;
  district: string;
  sort: DoctorSortField;
  order: DoctorSortOrder;
  page: number;
}

export const DEFAULT_DOCTOR_SEARCH: DoctorSearchParams = {
  q: "",
  departmentId: "",
  city: "",
  division: "",
  district: "",
  sort: "name",
  order: "asc",
  page: 1,
};

interface SearchParamsLike {
  get(name: string): string | null;
}

function parsePoisha(value: string | null): number | undefined {
  if (!value || !/^\d+$/.test(value)) {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

function parsePositivePage(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) {
    return 1;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export function parseDoctorSearchParams(
  params: SearchParamsLike,
): DoctorSearchParams {
  const page = parsePositivePage(params.get("page"));
  const sortValue = params.get("sort");
  const sort = DOCTOR_SORT_FIELDS.includes(sortValue as DoctorSortField)
    ? (sortValue as DoctorSortField)
    : "name";
  const order = params.get("order") === "desc" ? "desc" : "asc";
  const minFeePoisha = parsePoisha(params.get("minFee"));
  const maxFeePoisha = parsePoisha(params.get("maxFee"));

  // Ensure minFee <= maxFee when both are provided
  if (minFeePoisha !== undefined && maxFeePoisha !== undefined) {
    if (minFeePoisha > maxFeePoisha) {
      return DEFAULT_DOCTOR_SEARCH;
    }
  }

  return {
    q: params.get("q")?.trim() ?? "",
    departmentId: params.get("departmentId")?.trim() ?? "",
    ...(minFeePoisha !== undefined ? { minFeePoisha } : {}),
    ...(maxFeePoisha !== undefined ? { maxFeePoisha } : {}),
    city: params.get("city")?.trim() ?? "",
    division: params.get("division")?.trim() ?? "",
    district: params.get("district")?.trim() ?? "",
    sort,
    order,
    page,
  };
}

/** Serializes only non-default values so catalog URLs stay readable. */
export function buildDoctorSearchQuery(params: DoctorSearchParams): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.departmentId) search.set("departmentId", params.departmentId);
  if (params.minFeePoisha !== undefined) {
    search.set("minFee", String(params.minFeePoisha));
  }
  if (params.maxFeePoisha !== undefined) {
    search.set("maxFee", String(params.maxFeePoisha));
  }
  if (params.city) search.set("city", params.city);
  if (params.division) search.set("division", params.division);
  if (params.district) search.set("district", params.district);
  if (params.sort !== "name") search.set("sort", params.sort);
  if (params.order !== "asc") search.set("order", params.order);
  if (params.page > 1) search.set("page", String(params.page));
  return search.toString();
}

/** Converts a taka form value to integer poisha, or undefined when empty. */
export function takaToPoisha(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const taka = Number(trimmed);
  if (!Number.isFinite(taka) || taka < 0) {
    return undefined;
  }
  return Math.round(taka * 100);
}

export function poishaToTakaInput(value: number | undefined): string {
  return value === undefined ? "" : String(value / 100);
}
