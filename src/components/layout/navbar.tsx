"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence } from "motion/react";
import { Menu, X } from "lucide-react";

import { Logo } from "@/components/shared/logo";
import { siteConfig } from "@/config/site";
import { useHomeNavigation } from "@/lib/hooks/use-home-navigation";
import { cn } from "@/lib/utils";
import { AuthActions } from "./auth-actions";
import { MobileNav } from "./mobile-nav";

export function Navbar() {
  const pathname = usePathname();
  const handleHomeNavigation = useHomeNavigation();
  const [scrolled, setScrolled] = useState(false);
  // The menu is tied to the pathname it was opened on, so navigating (for
  // example with the browser back button) closes it without an extra effect.
  const [menu, setMenu] = useState({ open: false, pathname });
  const menuOpen = menu.open && menu.pathname === pathname;

  const closeMenu = useCallback(
    () => setMenu({ open: false, pathname }),
    [pathname],
  );
  const toggleMenu = () => setMenu({ open: !menuOpen, pathname });

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const elevated = scrolled || menuOpen;

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full border-b transition-[background-color,border-color,box-shadow] duration-300",
        elevated
          ? "border-slate-900/5 bg-white/90 shadow-soft backdrop-blur-xl"
          : "border-transparent bg-white/70 backdrop-blur-md",
      )}
    >
      <div className="container-page flex h-18 items-center justify-between gap-4">
        <Logo onClick={handleHomeNavigation} />

        <nav aria-label="Primary" className="hidden xl:block">
          <ul className="flex items-center gap-0.5">
            {siteConfig.nav.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : !item.href.includes("#") &&
                    pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={
                      item.href === "/" ? handleHomeNavigation : undefined
                    }
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none",
                      isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "text-slate-600 hover:bg-emerald-50/70 hover:text-emerald-800",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 xl:flex">
          <AuthActions />
        </div>

        <button
          type="button"
          onClick={toggleMenu}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          aria-label={
            menuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          className="inline-flex size-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:bg-emerald-50 hover:text-emerald-700 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none xl:hidden"
        >
          {menuOpen ? (
            <X aria-hidden="true" className="size-5" />
          ) : (
            <Menu aria-hidden="true" className="size-5" />
          )}
        </button>
      </div>

      <AnimatePresence>
        {menuOpen ? <MobileNav onClose={closeMenu} /> : null}
      </AnimatePresence>
    </header>
  );
}
