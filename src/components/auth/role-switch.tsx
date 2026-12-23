import Link from "next/link";

import { withNextPath } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";

export type RegistrationRole = "patient" | "operator";

const OPTIONS: ReadonlyArray<{
  role: RegistrationRole;
  label: string;
  href: string;
}> = [
  { role: "patient", label: "Patient", href: "/register/patient" },
  { role: "operator", label: "Doctor / Operator", href: "/register/operator" },
];

/** Role selection for registration, expressed as two real routes. */
export function RoleSwitch({
  active,
  nextPath,
}: {
  active: RegistrationRole;
  nextPath?: string | null;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-slate-700 lg:text-xs">
        I am registering as
      </legend>
      <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5 lg:mt-1 lg:p-1">
        {OPTIONS.map((option) => (
          <Link
            key={option.role}
            href={withNextPath(option.href, nextPath)}
            aria-current={active === option.role ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center justify-center rounded-xl px-3 py-2 text-center text-xs font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none sm:text-sm lg:min-h-8 lg:py-1",
              active === option.role
                ? "bg-white text-emerald-700 shadow-xs"
                : "text-slate-600 hover:text-emerald-700",
            )}
          >
            {option.label}
          </Link>
        ))}
      </div>
    </fieldset>
  );
}
