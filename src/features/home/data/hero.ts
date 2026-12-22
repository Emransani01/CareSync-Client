import { ShieldCheck, Sparkles, Stethoscope } from "lucide-react";

import type { SelectOption } from "../types";

/**
 * Hero search preview options. These are sample choices for the homepage
 * search interface — live specialist search is not implemented in Task 01.
 */
export const specialtyOptions: readonly SelectOption[] = [
  { value: "cardiology", label: "Cardiology" },
  { value: "neurology", label: "Neurology" },
  { value: "pediatrics", label: "Pediatrics" },
  { value: "dermatology", label: "Dermatology" },
  { value: "orthopedics", label: "Orthopedics" },
  { value: "general-medicine", label: "General Medicine" },
];

export const locationOptions: readonly SelectOption[] = [
  { value: "dhaka", label: "Dhaka" },
  { value: "chattogram", label: "Chattogram" },
  { value: "sylhet", label: "Sylhet" },
  { value: "rajshahi", label: "Rajshahi" },
  { value: "khulna", label: "Khulna" },
];

export const popularSpecialties: readonly SelectOption[] = [
  { value: "cardiology", label: "Cardiology" },
  { value: "neurology", label: "Neurology" },
  { value: "pediatrics", label: "Pediatrics" },
];

export const heroTrustPoints = [
  { icon: Stethoscope, label: "Specialist-led care" },
  { icon: ShieldCheck, label: "Secure by design" },
  { icon: Sparkles, label: "AI-assisted guidance" },
] as const;
