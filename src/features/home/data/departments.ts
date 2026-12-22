import {
  Baby,
  Bone,
  Brain,
  HeartPulse,
  ScanFace,
  Stethoscope,
} from "lucide-react";

import type { Department } from "../types";

/**
 * Department overview content for the public homepage. These describe the
 * kinds of care each department covers; they are not a live directory count.
 */
export const departments: readonly Department[] = [
  {
    id: "cardiology",
    name: "Cardiology",
    description:
      "Comprehensive heart care — from blood pressure and cholesterol checks to ongoing cardiac support.",
    icon: HeartPulse,
    focusAreas: ["Heart health", "Blood pressure"],
    tone: "emerald",
  },
  {
    id: "neurology",
    name: "Neurology",
    description:
      "Evaluation and care for headaches, migraines, dizziness, nerve pain, and other neurological concerns.",
    icon: Brain,
    focusAreas: ["Headaches & migraine", "Nerve health"],
    tone: "sky",
  },
  {
    id: "pediatrics",
    name: "Pediatrics",
    description:
      "Gentle, family-centered care for infants, children, and teens — from routine checkups to growth concerns.",
    icon: Baby,
    focusAreas: ["Child wellness", "Growth & development"],
    tone: "amber",
  },
  {
    id: "dermatology",
    name: "Dermatology",
    description:
      "Care for skin, hair, and nail concerns, including acne, eczema, rashes, and long-term skin health.",
    icon: ScanFace,
    focusAreas: ["Skin health", "Acne & eczema"],
    tone: "teal",
  },
  {
    id: "orthopedics",
    name: "Orthopedics",
    description:
      "Support for bones, joints, and muscles — including sports injuries, back pain, and mobility concerns.",
    icon: Bone,
    focusAreas: ["Joint & bone health", "Sports injuries"],
    tone: "sky",
  },
  {
    id: "general-medicine",
    name: "General Medicine",
    description:
      "Your first point of contact for everyday illness, preventive checkups, and ongoing health concerns.",
    icon: Stethoscope,
    focusAreas: ["Everyday illness", "Preventive care"],
    tone: "emerald",
  },
];
