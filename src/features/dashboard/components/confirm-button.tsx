"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";

import { Button, type ButtonProps } from "@/components/ui/button";

interface ConfirmButtonProps {
  label: string;
  confirmLabel?: string;
  description?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  disabled?: boolean;
  /** Shows a spinner on the confirm action while the parent's request runs. */
  loading?: boolean;
  className?: string;
  onConfirm: () => void;
}

/**
 * Inline two-step confirmation. Browser confirm() dialogs are never used, and
 * the parent controls async pending state and error handling in `onConfirm`.
 */
export function ConfirmButton({
  label,
  confirmLabel = "Confirm",
  description = "This action cannot be undone.",
  variant = "destructive",
  size = "sm",
  disabled = false,
  loading = false,
  className,
  onConfirm,
}: ConfirmButtonProps) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        disabled={disabled || loading}
        loading={loading}
        onClick={() => setConfirming(true)}
      >
        {label}
      </Button>
    );
  }

  return (
    <div
      role="group"
      aria-label={`${label} confirmation`}
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3"
    >
      <p className="flex items-center gap-1.5 text-xs font-medium text-amber-900">
        <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
        {description}
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          variant={variant}
          size="sm"
          disabled={disabled || loading}
          loading={loading}
          onClick={() => {
            if (disabled || loading) {
              return;
            }
            setConfirming(false);
            onConfirm();
          }}
        >
          {confirmLabel}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => setConfirming(false)}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
