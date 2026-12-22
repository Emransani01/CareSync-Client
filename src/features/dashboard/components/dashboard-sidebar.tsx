"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, UserRound, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { UserRole } from "@/lib/api/auth";
import { roleLabel } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import {
  dashboardNavForRole,
  isDashboardNavItemActive,
} from "../navigation";

interface DashboardSidebarProps {
  role: UserRole;
  name: string;
}

/** Responsive role-aware dashboard navigation. */
export function DashboardSidebar({ role, name }: DashboardSidebarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const items = dashboardNavForRole(role);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <aside
      aria-label="Dashboard navigation"
      className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-soft lg:sticky lg:top-24"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.65rem] font-semibold tracking-[0.16em] text-slate-500 uppercase">
            Signed in as
          </p>
          <p className="mt-1 truncate font-heading text-base font-bold text-slate-900">
            {name}
          </p>
          <Badge variant="soft" className="mt-1.5">
            {roleLabel(role)}
          </Badge>
        </div>
        <Button
          ref={triggerRef}
          type="button"
          variant="outline"
          size="icon-sm"
          className="lg:hidden"
          aria-expanded={open}
          aria-controls="dashboard-navigation"
          aria-label={
            open ? "Close dashboard navigation" : "Open dashboard navigation"
          }
          onClick={() => setOpen((value) => !value)}
        >
          {open ? (
            <X aria-hidden="true" />
          ) : (
            <Menu aria-hidden="true" />
          )}
        </Button>
      </div>

      <nav
        id="dashboard-navigation"
        aria-label="Dashboard modules"
        className={cn(
          "mt-4 border-t border-slate-100 pt-4",
          open ? "block" : "hidden lg:block",
        )}
      >
        <ul className="grid gap-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isDashboardNavItemActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-start gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none",
                    active
                      ? "bg-emerald-600 text-white shadow-brand"
                      : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800",
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="block">{item.label}</span>
                    <span
                      className={cn(
                        "mt-0.5 block text-[0.7rem] leading-snug",
                        active ? "text-emerald-50/85" : "text-slate-500",
                      )}
                    >
                      {item.description}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-4 grid gap-1 border-t border-slate-100 pt-4">
        <Link
          href="/profile"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
        >
          <UserRound aria-hidden="true" className="size-4" />
          Profile settings
        </Link>
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="rounded-xl px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-50 hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
        >
          Back to public site
        </Link>
      </div>
    </aside>
  );
}
