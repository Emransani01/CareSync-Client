import { z } from "zod";

/**
 * Contact form validation. Subject/message limits mirror the Server's
 * SupportTicket model; name/email identify the sender in the UI (the ticket
 * itself is owned by the authenticated account).
 */
export const contactFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required.")
      .max(120, "Name is too long."),
    email: z
      .string()
      .trim()
      .min(1, "Email is required.")
      .max(254, "Email address is too long.")
      .email("Enter a valid email address."),
    subject: z
      .string()
      .trim()
      .min(1, "Subject is required.")
      .max(200, "Subject must be at most 200 characters."),
    message: z
      .string()
      .trim()
      .min(1, "Message is required.")
      .max(5000, "Message must be at most 5000 characters."),
  })
  .strict();

export type ContactFormInput = z.infer<typeof contactFormSchema>;
