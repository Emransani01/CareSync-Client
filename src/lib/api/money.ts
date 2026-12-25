import { z } from "zod";

/** Monetary presentation shared by all CareSync API DTOs (BDT). */
export const moneyPresentationSchema = z.object({
  poisha: z.number().int(),
  currency: z.literal("BDT"),
  amount: z.string(),
  display: z.string(),
});

export type MoneyPresentation = z.infer<typeof moneyPresentationSchema>;
