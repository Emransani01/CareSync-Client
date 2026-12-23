import {
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FormFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Accessible label + hint/error wiring for a single form control.
 *
 * Required state is conveyed to assistive technology both through hidden
 * label text and, when the child is the direct control (its `id` matches),
 * through `aria-required`. Wrapped composites keep their own control ids and
 * are covered by the label text.
 */
export function FormField({
  id,
  label,
  error,
  hint,
  required = false,
  className,
  children,
}: FormFieldProps) {
  const enhancedChildren =
    required &&
    isValidElement(children) &&
    (children.props as { id?: unknown }).id === id
      ? cloneElement(children as ReactElement<Record<string, unknown>>, {
          "aria-required": true,
        })
      : children;

  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-slate-700">
        {label}
        {required ? (
          <>
            <span aria-hidden="true" className="text-rose-500">
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        ) : null}
      </Label>
      {enhancedChildren}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs leading-relaxed text-slate-500">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs font-medium text-rose-600"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
