"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/components/providers/auth-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  appointmentsPathForRole,
  dashboardPathForRole,
  roleLabel,
} from "@/lib/auth/roles";

const MENU_ID = "account-menu";

interface UserMenuProps {
  onNavigate?: () => void;
}

/**
 * Authenticated navbar control: avatar, name, role badge, and a disclosure
 * menu for dashboard/profile/appointments/logout.
 */
export function UserMenu({ onNavigate }: UserMenuProps) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      const menuItems = Array.from(
        menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ??
          [],
      );
      const activeIndex = menuItems.indexOf(
        document.activeElement as HTMLElement,
      );
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        menuItems[
          activeIndex < 0 ? 0 : (activeIndex + 1) % menuItems.length
        ]?.focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        menuItems[
          activeIndex <= 0 ? menuItems.length - 1 : activeIndex - 1
        ]?.focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        menuItems[0]?.focus();
      } else if (event.key === "End") {
        event.preventDefault();
        menuItems.at(-1)?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    // Move keyboard focus into the menu once it is rendered.
    menuRef.current
      ?.querySelector<HTMLElement>('[role="menuitem"]')
      ?.focus();
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!user) {
    return null;
  }

  const navigate = () => {
    setOpen(false);
    onNavigate?.();
  };

  const items = [
    {
      label: "Dashboard",
      href: dashboardPathForRole(user.role),
      icon: LayoutDashboard,
    },
    { label: "My Appointments", href: appointmentsPathForRole(user.role), icon: CalendarDays },
    { label: "Profile Settings", href: "/profile", icon: UserRound },
  ];

  const handleLogout = async () => {
    setOpen(false);
    onNavigate?.();
    const revoked = await logout();
    if (revoked) {
      toast.success("Signed out", {
        description: "Your session has been cleared.",
      });
    } else {
      toast.warning("Signed out on this device", {
        description:
          "The server session could not be revoked and will expire automatically.",
      });
    }
    router.push("/");
    router.refresh();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? MENU_ID : undefined}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1 pr-3 pl-1 text-left shadow-xs transition-colors hover:border-emerald-300 hover:bg-emerald-50/60 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
      >
        <Avatar name={user.name} src={user.avatarUrl} />
        <span className="min-w-0">
          <span className="block max-w-36 truncate text-sm font-semibold text-slate-800">
            {user.name}
          </span>
          <Badge variant="soft" className="mt-0.5 px-2 py-0 text-[0.65rem]">
            {roleLabel(user.role)}
          </Badge>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 text-slate-500"
        />
      </button>

      {open ? (
        <div
          ref={menuRef}
          id={MENU_ID}
          role="menu"
          aria-label="Account"
          className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card"
        >
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="truncate text-sm font-semibold text-slate-900">
              {user.name}
            </p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <ul className="p-1.5">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  role="menuitem"
                  href={item.href}
                  onClick={navigate}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-800 focus-visible:bg-emerald-50 focus-visible:outline-none"
                >
                  <item.icon aria-hidden="true" className="size-4" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="border-t border-slate-100 p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleLogout()}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 focus-visible:bg-rose-50 focus-visible:outline-none"
            >
              <LogOut aria-hidden="true" className="size-4" />
              Log out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
