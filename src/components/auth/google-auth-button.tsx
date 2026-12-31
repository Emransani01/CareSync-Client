"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { GoogleIcon } from "@/components/icons/social-icons";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { authErrorMessageFor } from "@/lib/auth/form-errors";
import { dashboardPathForRole, safeNextPath } from "@/lib/auth/roles";

interface GoogleAuthButtonProps {
  nextPath?: string | null;
  disabled?: boolean;
}

/**
 * Google sign-in through the existing Server OAuth flow. The Server callback
 * returns auth JSON in a popup and sets the refresh/CSRF cookies; this button
 * detects the rotated CSRF cookie and restores the session in the main tab.
 */
export function GoogleAuthButton({
  nextPath,
  disabled = false,
}: GoogleAuthButtonProps) {
  const { loginWithGoogle } = useAuth();
  const router = useRouter();
  const pendingRef = useRef(false);
  const [pending, setPending] = useState(false);

  const handleClick = async () => {
    if (pendingRef.current || disabled) {
      return;
    }
    pendingRef.current = true;
    setPending(true);
    try {
      const user = await loginWithGoogle();
      if (!user) {
        toast.info("Google sign-in was cancelled or closed.");
        return;
      }
      toast.success(`Welcome, ${user.name}.`);
      router.replace(
        safeNextPath(nextPath) ?? dashboardPathForRole(user.role),
      );
    } catch (error) {
      toast.error("Google sign-in failed", {
        description: authErrorMessageFor(error),
      });
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  return (
    <Button
      type="button"
      variant="default"
      size="lg"
      className="w-full"
      onClick={() => void handleClick()}
      disabled={disabled}
      loading={pending}
    >
      <GoogleIcon className="size-4 mr-2" />
      {pending ? "Connecting to Google…" : "Continue with Google"}
    </Button>
  );
}