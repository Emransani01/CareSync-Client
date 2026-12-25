import { z } from "zod";

export const DEPARTMENT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const optionalSlugSchema = z
  .string()
  .trim()
  .max(100, "Slug must be at most 100 characters.")
  .refine(
    (value) => value.length === 0 || DEPARTMENT_SLUG_PATTERN.test(value),
    "Slug must be lowercase kebab-case (letters, digits, single hyphens).",
  );

export const departmentFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Department name is required.")
    .max(100, "Department name must be at most 100 characters."),
  slug: optionalSlugSchema,
  description: z
    .string()
    .trim()
    .max(2000, "Description must be at most 2000 characters."),
  icon: z.string().trim().max(100, "Icon must be at most 100 characters."),
});

export type DepartmentFormValues = z.infer<typeof departmentFormSchema>;

export function parseDepartmentForm(
  data: FormData,
): { success: true; data: DepartmentFormValues } | { success: false; errors: Record<string, string> } {
  const parsed = departmentFormSchema.safeParse({
    name: String(data.get("name") ?? ""),
    slug: String(data.get("slug") ?? ""),
    description: String(data.get("description") ?? ""),
    icon: String(data.get("icon") ?? ""),
  });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && errors[key] === undefined) {
        errors[key] = issue.message;
      }
    }
    return { success: false, errors };
  }
  return { success: true, data: parsed.data };
}
