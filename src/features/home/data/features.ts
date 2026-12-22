import {
  CalendarCheck,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";

import type { Feature } from "../types";

/**
 * Homepage feature highlights. Product capability copy — no metrics or claims
 * that depend on live platform data.
 */
export const features: readonly Feature[] = [
  {
    id: "expert-doctors",
    title: "Expert Doctors",
    description:
      "Explore detailed specialist profiles with qualifications, experience, and consultation fees — all in one place.",
    icon: Stethoscope,
    tone: "emerald",
  },
  {
    id: "easy-booking",
    title: "Easy Booking",
    description:
      "Find an available slot that fits your day and confirm your appointment in just a few clear steps.",
    icon: CalendarCheck,
    tone: "sky",
  },
  {
    id: "secure-payments",
    title: "Secure Payments",
    description:
      "Pay consultation fees through a protected checkout, with clear receipts and refund tracking built in.",
    icon: ShieldCheck,
    tone: "teal",
  },
  {
    id: "ai-health-assistant",
    title: "AI Health Assistant",
    description:
      "Not sure where to start? CareSync AI helps you understand your options and points you to the right department.",
    icon: Sparkles,
    tone: "amber",
  },
];
