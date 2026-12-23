import { Check, Circle } from "lucide-react";

import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@/lib/auth/password";
import { cn } from "@/lib/utils";

interface PasswordRequirementsProps {
  password: string;
  id?: string;
  className?: string;
}

const RULES: ReadonlyArray<{ label: string; test: (value: string) => boolean }> =
  [
    {
      label: `${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} characters`,
      test: (value) =>
        value.length >= PASSWORD_MIN_LENGTH &&
        value.length <= PASSWORD_MAX_LENGTH,
    },
    { label: "One lowercase letter", test: (value) => /[a-z]/.test(value) },
    { label: "One uppercase letter", test: (value) => /[A-Z]/.test(value) },
    {
      label: "One symbol",
      test: (value) => /[^A-Za-z0-9]/.test(value),
    },
  ];

/**
 * Live checklist mirroring the Server password policy.
 *
 * The whole list is not a live region (that would re-announce every rule on
 * each keystroke). A concise, atomic summary announces only when the number of
 * satisfied rules changes; the list stays available for navigation and is the
 * field's `aria-describedby` target.
 */
export function PasswordRequirements({
  password,
  id,
  className,
}: PasswordRequirementsProps) {
  const metCount = RULES.filter((rule) => rule.test(password)).length;

  return (
    <>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {metCount} of {RULES.length} password requirements met.
      </p>
      <ul id={id} className={cn("grid gap-1 text-xs sm:grid-cols-2", className)}>
        {RULES.map((rule) => {
          const met = rule.test(password);
          return (
            <li
              key={rule.label}
              className={cn(
                "flex items-center gap-1.5",
                met ? "text-emerald-700" : "text-slate-600",
              )}
            >
              {met ? (
                <Check aria-hidden="true" className="size-3.5" />
              ) : (
                <Circle aria-hidden="true" className="size-3.5" />
              )}
              {rule.label}
              <span className="sr-only">
                {met ? " requirement met" : " requirement not met"}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
