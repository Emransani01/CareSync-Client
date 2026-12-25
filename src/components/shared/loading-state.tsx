import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

interface LoadingStateProps {
  label?: string;
  description?: string;
  className?: string;
  /**
   * `section` is the standard centered block, `page` fills a full page or
   * protected-route viewport, and `inline` is a compact row for filters,
   * pagination, and other local refreshes.
   */
  variant?: "section" | "page" | "inline";
  size?: "sm" | "md" | "lg";
}

/**
 * Accessible loading state shared across the application. It always exposes a
 * polite status announcement so assistive technology users hear what is
 * happening while visual content is still loading.
 */
export function LoadingState({
  label = "Loading…",
  description,
  className,
  variant = "section",
  size = "md",
}: LoadingStateProps) {
  if (variant === "inline") {
    return (
      <InlineLoader
        label={label}
        className={className}
        size={size === "lg" ? "md" : size}
      />
    );
  }

  const iconSize = size === "lg" ? "lg" : size === "sm" ? "sm" : "md";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 text-center",
        variant === "page"
          ? "min-h-[60vh] w-full py-16"
          : size === "sm"
            ? "py-6"
            : "py-12",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-600/10",
          iconSize === "lg"
            ? "size-14"
            : iconSize === "sm"
              ? "size-10"
              : "size-12",
        )}
      >
        <Spinner
          aria-hidden="true"
          size={iconSize === "lg" ? "lg" : iconSize === "sm" ? "md" : "lg"}
        />
      </span>
      <div>
        <p className="text-sm font-semibold text-slate-800">{label}</p>
        {description ? (
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        ) : null}
      </div>
    </div>
  );
}

interface FullPageLoadingProps {
  label?: string;
  description?: string;
  className?: string;
}

/** Full-page loader used for route-level and session initialization waits. */
export function FullPageLoading({
  label = "Loading…",
  description,
  className,
}: FullPageLoadingProps) {
  return (
    <LoadingState
      label={label}
      description={description}
      variant="page"
      size="lg"
      className={cn("px-6", className)}
    />
  );
}

interface InlineLoaderProps {
  label?: string;
  className?: string;
  size?: "xs" | "sm" | "md";
}

/**
 * Compact inline spinner for filters, pagination, and background refreshes
 * that should not replace the content already on screen.
 */
export function InlineLoader({
  label = "Loading…",
  className,
  size = "sm",
}: InlineLoaderProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        "inline-flex items-center gap-2 text-xs font-medium text-slate-500",
        className,
      )}
    >
      <Spinner aria-hidden="true" size={size} className="text-emerald-600" />
      <span>{label}</span>
    </span>
  );
}
