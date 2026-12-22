import { CalendarCheck, HeartHandshake, Star, Users } from "lucide-react";

import type { DemoTrustMetric } from "../types";

/**
 * DEMO DATA — illustrative platform metrics only.
 *
 * These numbers are invented for the homepage preview and must never be
 * presented as live CareSync statistics. The trust section labels them as demo
 * values next to the figures themselves.
 */
export const demoTrustMetrics: readonly DemoTrustMetric[] = [
  {
    id: "specialist-profiles",
    value: "120+",
    label: "Specialist profiles",
    icon: Users,
    isDemo: true,
  },
  {
    id: "appointments-booked",
    value: "25k+",
    label: "Appointments booked",
    icon: CalendarCheck,
    isDemo: true,
  },
  {
    id: "average-rating",
    value: "4.9/5",
    label: "Average patient rating",
    icon: Star,
    isDemo: true,
  },
  {
    id: "would-recommend",
    value: "98%",
    label: "Would recommend",
    icon: HeartHandshake,
    isDemo: true,
  },
];
