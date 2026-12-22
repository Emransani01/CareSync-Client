import { z } from "zod";

/** Shared pagination metadata returned by CareSync list endpoints. */
export const paginationSchema = z.object({
  page: z.number().int(),
  limit: z.number().int(),
  totalItems: z.number().int(),
  totalPages: z.number().int(),
  hasNextPage: z.boolean(),
  hasPreviousPage: z.boolean(),
});

export type ApiPagination = z.infer<typeof paginationSchema>;
