import { toast } from "sonner";

interface ComingSoonOptions {
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

/**
 * Honest feedback for actions that belong to a future task. Never use browser
 * `alert()`, `confirm()` or `prompt()` — route all feedback through toasts.
 */
export function notifyComingSoon(
  feature: string,
  options: ComingSoonOptions = {},
): void {
  toast.info(`${feature} is coming soon`, {
    description:
      options.description ??
      "This part of CareSync is being prepared for an upcoming release.",
    ...(options.action ? { action: options.action } : {}),
  });
}
