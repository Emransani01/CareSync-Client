import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
  compact?: boolean;
}

/** Shared dashed empty state with an optional next-step action. */
export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 text-center",
        compact ? "py-7" : "py-10",
        className,
      )}
    >
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        {icon ?? <Inbox aria-hidden="true" className="size-6" />}
      </span>
      <p className="mt-4 font-heading text-lg font-bold text-slate-800">
        {title}
      </p>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}
