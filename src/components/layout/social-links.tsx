import {
  FacebookIcon,
  GithubIcon,
  LinkedInIcon,
} from "@/components/icons/social-icons";
import { cn } from "@/lib/utils";

const socialProfiles = [
  {
    id: "facebook",
    label: "Facebook",
    href: "https://www.facebook.com/Emransani40/",
    Icon: FacebookIcon,
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/emran-hossain-e1/",
    Icon: LinkedInIcon,
  },
  {
    id: "github",
    label: "GitHub",
    href: "https://github.com/Emransani01",
    Icon: GithubIcon,
  },
] as const;

export function SocialLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Social media">
      <ul className={cn("flex items-center gap-2.5", className)}>
        {socialProfiles.map(({ id, label, href, Icon }) => (
          <li key={id}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`CareSync on ${label}`}
              className="inline-flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
            >
              <Icon aria-hidden="true" className="size-[1.05rem]" />
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
