import type { LucideIcon } from "lucide-react";

export type Tone = "emerald" | "sky" | "teal" | "amber";

export interface Feature {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  tone: Tone;
}

export interface Department {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  focusAreas: readonly string[];
  tone: Tone;
}

export interface JourneyStep {
  id: string;
  step: number;
  title: string;
  description: string;
  icon: LucideIcon;
}

/**
 * Shape used by the homepage's synthetic demo doctor cards. This is NOT the
 * server discovery DTO — real API records are typed in `@/lib/api/discovery`.
 */
export interface DemoDoctor {
  id: string;
  name: string;
  specialty: string;
  departmentId: string;
  qualifications: string;
  experienceYears: number;
  /** Illustrative sample rating (demo data only). */
  rating: number;
  /** Illustrative sample review count (demo data only). */
  reviewCount: number;
  consultationFeeBdt: number;
  image: string;
  imageAlt: string;
  languages: readonly string[];
  isDemo: true;
  /** Demo profiles are never presented as verified platform doctors. */
  verified: boolean;
}

export interface DemoTrustMetric {
  id: string;
  value: string;
  label: string;
  icon: LucideIcon;
  isDemo: true;
}

export interface DemoTestimonial {
  id: string;
  quote: string;
  author: string;
  persona: string;
  initials: string;
  tone: Tone;
  isDemo: true;
}

export interface SelectOption {
  value: string;
  label: string;
}
