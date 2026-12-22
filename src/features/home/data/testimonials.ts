import type { DemoTestimonial } from "../types";

/**
 * DEMO DATA — synthetic testimonials.
 *
 * These quotes were written for this preview to illustrate the kind of
 * experience CareSync is designed to support. The authors are fictional
 * personas — not real patients — and the quotes make no clinical claims.
 */
export const demoTestimonials: readonly DemoTestimonial[] = [
  {
    id: "demo-testimonial-1",
    quote:
      "I wasn't sure whether my recurring headaches needed a neurologist or just a regular check-up. CareSync AI suggested a starting point, and I had a clear plan for my appointment in minutes.",
    author: "Farzana A.",
    persona: "Sample persona · Dhaka",
    initials: "FA",
    tone: "emerald",
    isDemo: true,
  },
  {
    id: "demo-testimonial-2",
    quote:
      "Choosing a time slot and knowing the consultation fee up front made the whole process feel calm. I didn't have to call around or wait on hold to get organized.",
    author: "Rakib H.",
    persona: "Sample persona · Chattogram",
    initials: "RH",
    tone: "sky",
    isDemo: true,
  },
  {
    id: "demo-testimonial-3",
    quote:
      "As a parent, being able to find a pediatrician and understand what to expect before the visit gave me real peace of mind. Everything I needed was in one place.",
    author: "Sadia K.",
    persona: "Sample persona · Sylhet",
    initials: "SK",
    tone: "teal",
    isDemo: true,
  },
];
