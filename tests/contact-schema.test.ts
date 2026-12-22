import { describe, expect, it } from "vitest";

import { contactFormSchema } from "@/lib/contact/schemas";

const VALID = {
  name: "Synthetic Patient",
  email: "patient@example.com",
  subject: "Booking question",
  message: "How do I reschedule my appointment?",
};

describe("contact form schema", () => {
  it("accepts a valid message and trims values", () => {
    const parsed = contactFormSchema.safeParse({
      ...VALID,
      name: "  Synthetic Patient  ",
      subject: "  Booking question  ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Synthetic Patient");
      expect(parsed.data.subject).toBe("Booking question");
    }
  });

  it("rejects missing or invalid fields", () => {
    for (const payload of [
      { ...VALID, name: "" },
      { ...VALID, email: "not-an-email" },
      { ...VALID, email: "" },
      { ...VALID, subject: "" },
      { ...VALID, subject: "x".repeat(201) },
      { ...VALID, message: "" },
      { ...VALID, message: "x".repeat(5001) },
      { ...VALID, role: "admin" },
    ]) {
      expect(contactFormSchema.safeParse(payload).success).toBe(false);
    }
  });
});
