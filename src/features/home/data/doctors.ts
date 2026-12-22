import type { DemoDoctor } from "../types";

/**
 * DEMO DATA — synthetic and illustrative only.
 *
 * These profiles are fictional sample content used to demonstrate the
 * homepage card layout. They are NOT real platform doctors, are NOT verified
 * listings, and are NOT fetched from the CareSync API. Ratings, review counts,
 * experience, and fees are invented for this preview.
 *
 * Portraits are stock photographs used for illustration only
 * (see public/images/CREDITS.md). Real doctor data must come from
 * `@/lib/api/discovery` once the discovery endpoints are wired up.
 */
export const demoDoctors: readonly DemoDoctor[] = [
  {
    id: "demo-doctor-cardiology",
    name: "Dr. Farhana Rahman",
    specialty: "Cardiology",
    departmentId: "cardiology",
    qualifications: "MBBS, FCPS (Cardiology)",
    experienceYears: 14,
    rating: 4.9,
    reviewCount: 128,
    consultationFeeBdt: 1200,
    image: "/images/doctors/farhana-rahman.webp",
    imageAlt:
      "Illustrative stock portrait of a smiling doctor in a white coat outdoors",
    languages: ["Bangla", "English"],
    isDemo: true,
    verified: false,
  },
  {
    id: "demo-doctor-neurology",
    name: "Dr. Arif Hossain",
    specialty: "Neurology",
    departmentId: "neurology",
    qualifications: "MBBS, MD (Neurology)",
    experienceYears: 11,
    rating: 4.8,
    reviewCount: 96,
    consultationFeeBdt: 1000,
    image: "/images/doctors/arif-hossain.webp",
    imageAlt:
      "Illustrative stock portrait of a doctor with glasses and a stethoscope in a white coat",
    languages: ["Bangla", "English"],
    isDemo: true,
    verified: false,
  },
  {
    id: "demo-doctor-pediatrics",
    name: "Dr. Nusrat Jahan",
    specialty: "Pediatrics",
    departmentId: "pediatrics",
    qualifications: "MBBS, FCPS (Pediatrics)",
    experienceYears: 9,
    rating: 4.9,
    reviewCount: 142,
    consultationFeeBdt: 800,
    image: "/images/doctors/nusrat-jahan.webp",
    imageAlt:
      "Illustrative stock portrait of a smiling pediatrician holding a stethoscope",
    languages: ["Bangla", "English"],
    isDemo: true,
    verified: false,
  },
  {
    id: "demo-doctor-orthopedics",
    name: "Dr. Tanvir Ahmed",
    specialty: "Orthopedics",
    departmentId: "orthopedics",
    qualifications: "MBBS, MS (Orthopedics)",
    experienceYears: 12,
    rating: 4.7,
    reviewCount: 74,
    consultationFeeBdt: 1100,
    image: "/images/doctors/tanvir-ahmed.webp",
    imageAlt:
      "Illustrative stock portrait of a doctor in a white coat with arms crossed",
    languages: ["Bangla", "English"],
    isDemo: true,
    verified: false,
  },
];
