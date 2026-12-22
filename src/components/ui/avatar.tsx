import { cn } from "@/lib/utils";

interface AvatarProps {
  name: string;
  src?: string;
  className?: string;
}

function initialsOf(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  if (parts.length === 0) {
    return "?";
  }
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

/** Small accessible avatar with an initials fallback for missing images. */
export function Avatar({ name, src, className }: AvatarProps) {
  if (src) {
    return (
      // Arbitrary user-provided hosts cannot be allowlisted in next.config,
      // so a plain img is used for this small, non-critical avatar.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        aria-hidden="true"
        className={cn(
          "size-9 shrink-0 rounded-full border border-emerald-600/15 object-cover",
          className,
        )}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-700 ring-1 ring-emerald-600/15",
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
