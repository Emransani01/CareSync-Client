"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

/**
 * App-wide toast outlet. Use the helpers in `@/lib/notifications` (or `toast`
 * from `sonner`) instead of browser `alert()`, `confirm()` or `prompt()`.
 */
function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="top-right"
      richColors
      closeButton
      toastOptions={{ className: "font-sans" }}
      {...props}
    />
  );
}

export { Toaster };
