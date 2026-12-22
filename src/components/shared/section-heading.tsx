import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  as?: "h2" | "h3";
  id?: string;
  className?: string;
  action?: ReactNode;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
  as: Heading = "h2",
  id,
  className,
  action,
}: SectionHeadingProps) {
  const centered = align === "center";

  return (
    <div
      className={cn(
        "flex flex-col gap-6",
        centered
          ? "items-center text-center"
          : "items-start text-left lg:flex-row lg:items-end lg:justify-between",
        className,
      )}
    >
      <div className={cn("max-w-2xl", centered && "mx-auto")}>
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-600/15 bg-emerald-50 px-3.5 py-1.5 text-[0.7rem] font-semibold tracking-[0.16em] text-emerald-700 uppercase">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-emerald-500"
          />
          {eyebrow}
        </span>
        <Heading
          id={id}
          className="mt-4 font-heading text-3xl font-extrabold tracking-tight text-balance text-slate-900 sm:text-4xl lg:text-[2.6rem] lg:leading-[1.12]"
        >
          {title}
        </Heading>
        {description ? (
          <p className="mt-4 text-base leading-relaxed text-pretty text-slate-600 sm:text-lg">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
