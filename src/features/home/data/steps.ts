import {
  CalendarClock,
  CreditCard,
  UserRoundSearch,
  Video,
} from "lucide-react";

import type { JourneyStep } from "../types";

/** The assignment's four-step patient journey. */
export const journeySteps: readonly JourneyStep[] = [
  {
    id: "find-doctor",
    step: 1,
    title: "Find Doctor",
    description:
      "Search verified specialists by department, consultation fee, and location, then compare real profiles.",
    icon: UserRoundSearch,
  },
  {
    id: "pick-slot",
    step: 2,
    title: "Pick Slot",
    description:
      "Choose an available consultation time that fits your schedule, in person at a clinic or online.",
    icon: CalendarClock,
  },
  {
    id: "instant-payment",
    step: 3,
    title: "Instant Payment",
    description:
      "Pay securely online. Your booking is confirmed only after the Server verifies the payment.",
    icon: CreditCard,
  },
  {
    id: "get-consultation",
    step: 4,
    title: "Get Consultation",
    description:
      "Meet your doctor at the clinic or online, with prescriptions, notes, and records kept in one place.",
    icon: Video,
  },
];
