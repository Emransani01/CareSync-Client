"use client";

import { toast } from "sonner";

import {
  FacebookIcon,
  InstagramIcon,
  LinkedInIcon,
  XIcon,
} from "@/components/icons/social-icons";
import { cn } from "@/lib/utils";

const socialProfiles = [
  { id: "x", label: "X", Icon: XIcon },
  { id: "instagram", label: "Instagram", Icon: InstagramIcon },
  { id: "facebook", label: "Facebook", Icon: FacebookIcon },
  { id: "linkedin", label: "LinkedIn", Icon: LinkedInIcon },
] as const;

/**
 * Social profile shortcuts. Official handles are not available yet, so each
 * control explains that it is a placeholder rather than linking to an
 * unrelated or invented account.
 */
export function SocialLinks({ className }: { className?: string }) {
  return (
    <ul
      aria-label="CareSync social profiles (coming soon)"
      className={cn("flex items-center gap-2.5", className)}
    >
      {socialProfiles.map(({ id, label, Icon }) => (
        <li key={id}>
          <button
            type="button"
            aria-label={`CareSync on ${label} — coming soon`}
            title={`${label} — coming soon`}
            onClick={() =>
              toast.info(`CareSync on ${label} is coming soon`, {
                description:
                  "Our official social profiles will be linked here once they are live.",
              })
            }
            className="inline-flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
          >
            <Icon className="size-[1.05rem]" />
          </button>
        </li>
      ))}
    </ul>
  );
}
