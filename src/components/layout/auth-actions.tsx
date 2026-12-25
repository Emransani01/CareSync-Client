"use client";

import { useAuth } from "@/components/providers/auth-provider";
import { ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { UserMenu } from "./user-menu";

interface AuthActionsProps {
  className?: string;
  fullWidth?: boolean;
  onAction?: () => void;
}

/**
 * Navbar auth control. Signed-out visitors get Login/Register links;
 * authenticated users get the avatar/name/role menu. No placeholder toasts.
 */
export function AuthActions({
  className,
  fullWidth = false,
  onAction,
}: AuthActionsProps) {
  const { status, isAuthenticated } = useAuth();

  if (status === "loading") {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn(fullWidth ? "block w-full" : "inline-flex")}
      >
        <span className="sr-only">Checking your session…</span>
        <Skeleton
          className={cn(
            "h-10 rounded-full",
            fullWidth ? "w-full" : "w-36",
            className,
          )}
        />
      </span>
    );
  }

  if (isAuthenticated) {
    return (
      <div className={cn(fullWidth ? "w-full" : undefined, className)}>
        <UserMenu onNavigate={onAction} />
      </div>
    );
  }

  const sizeClass = fullWidth ? "h-11 w-full px-4" : "h-10 px-4";

  return (
    <div
      className={cn(
        fullWidth ? "grid grid-cols-2 gap-3" : "flex items-center gap-2",
        className,
      )}
    >
      <ButtonLink
        href="/login"
        variant="ghost"
        size="sm"
        className={sizeClass}
        onClick={onAction}
      >
        Log in
      </ButtonLink>
      <ButtonLink
        href="/register/patient"
        size="sm"
        className={sizeClass}
        onClick={onAction}
      >
        Register
      </ButtonLink>
    </div>
  );
}
