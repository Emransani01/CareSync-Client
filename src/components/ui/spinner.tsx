import * as React from "react";
import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

const spinnerSizes = {
  xs: "size-3",
  sm: "size-4",
  md: "size-5",
  lg: "size-6",
} as const;

type SpinnerSize = keyof typeof spinnerSizes;

interface SpinnerProps
  extends Omit<React.ComponentProps<typeof LoaderCircle>, "aria-hidden"> {
  size?: SpinnerSize;
  /** When provided, the spinner itself is announced as a status. */
  label?: string;
}

/**
 * Shared animated loading indicator. Decorative by default (callers provide a
 * visible status label); pass `label` to expose it as an accessible status.
 * Respects reduced-motion preferences.
 */
function Spinner({ className, size = "sm", label, ...props }: SpinnerProps) {
  if (label) {
    return (
      <LoaderCircle
        data-slot="spinner"
        role="status"
        aria-label={label}
        className={cn(
          "animate-spin motion-reduce:animate-none",
          spinnerSizes[size],
          className,
        )}
        {...props}
      />
    );
  }
  return (
    <LoaderCircle
      data-slot="spinner"
      aria-hidden="true"
      className={cn(
        "animate-spin motion-reduce:animate-none",
        spinnerSizes[size],
        className,
      )}
      {...props}
    />
  );
}

export { Spinner };
export type { SpinnerProps, SpinnerSize };
