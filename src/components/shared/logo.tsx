import Link from "next/link";
import { HeartPulse } from "lucide-react";

import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  href?: string;
  showWordmark?: boolean;
  /** Optional click handler forwarded to the brand link. */
  onClick?: () => void;
}

export function Logo({
  className,
  href = "/",
  showWordmark = true,
  onClick,
}: LogoProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label="CareSync — home"
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-xl outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/25",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="relative inline-flex size-10 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-500 to-teal-600 text-white shadow-brand transition-transform duration-300 group-hover:-translate-y-0.5"
      >
        <HeartPulse className="size-5" strokeWidth={2.2} />
        <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-white bg-emerald-300" />
      </span>
      {showWordmark ? (
        <span className="font-heading text-[1.35rem] leading-none font-extrabold tracking-tight text-slate-900">
          Care<span className="text-emerald-600">Sync</span>
        </span>
      ) : null}
    </Link>
  );
}
