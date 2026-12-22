import type { ReactNode } from "react";

interface AuthCardProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared visual shell for the login and registration forms. */
export function AuthCard({
  title,
  description,
  children,
  footer,
}: AuthCardProps) {
  return (
    <div className="w-full rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-card sm:p-8">
      <h1 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        {description}
      </p>
      <div className="mt-6">{children}</div>
      {footer ? (
        <div className="mt-6 border-t border-slate-100 pt-5 text-sm text-slate-600">
          {footer}
        </div>
      ) : null}
    </div>
  );
}
