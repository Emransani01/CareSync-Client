import { cn } from "@/lib/utils";
import { toneStyles } from "../tone";
import type { Feature } from "../types";

interface FeatureCardProps {
  feature: Feature;
  index: number;
}

export function FeatureCard({ feature, index }: FeatureCardProps) {
  const Icon = feature.icon;
  const tone = toneStyles[feature.tone];

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-card lg:p-7">
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -top-10 -right-10 size-32 rounded-full opacity-60 blur-2xl transition-opacity duration-300 group-hover:opacity-100",
          tone.blob,
        )}
      />
      <div className="relative flex items-start justify-between gap-3">
        <span
          className={cn(
            "inline-flex size-12 items-center justify-center rounded-2xl ring-1 transition-transform duration-300 group-hover:scale-105",
            tone.tile,
          )}
        >
          <Icon aria-hidden="true" className="size-6" strokeWidth={2} />
        </span>
        <span
          aria-hidden="true"
          className="font-heading text-xs font-bold tracking-[0.2em] text-slate-300"
        >
          {String(index + 1).padStart(2, "0")}
        </span>
      </div>
      <h3 className="relative mt-6 font-heading text-lg font-bold text-slate-900">
        {feature.title}
      </h3>
      <p className="relative mt-2.5 text-sm leading-relaxed text-slate-600">
        {feature.description}
      </p>
    </article>
  );
}
