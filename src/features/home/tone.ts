import type { Tone } from "./types";

interface ToneStyle {
  /** Icon tile: background, text colour and hairline ring. */
  tile: string;
  /** Soft decorative glow used behind cards. */
  blob: string;
  /** Small chip styling. */
  chip: string;
}

export const toneStyles: Record<Tone, ToneStyle> = {
  emerald: {
    tile: "bg-emerald-50 text-emerald-600 ring-emerald-600/10",
    blob: "bg-emerald-200/70",
    chip: "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
  },
  sky: {
    tile: "bg-sky-50 text-sky-600 ring-sky-600/10",
    blob: "bg-sky-200/70",
    chip: "bg-sky-50 text-sky-700 ring-sky-600/10",
  },
  teal: {
    tile: "bg-teal-50 text-teal-600 ring-teal-600/10",
    blob: "bg-teal-200/70",
    chip: "bg-teal-50 text-teal-700 ring-teal-600/10",
  },
  amber: {
    tile: "bg-amber-50 text-amber-600 ring-amber-600/10",
    blob: "bg-amber-200/70",
    chip: "bg-amber-50 text-amber-800 ring-amber-600/10",
  },
};
