"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";

import { siteConfig } from "@/config/site";
import { useHomeNavigation } from "@/lib/hooks/use-home-navigation";
import { AuthActions } from "./auth-actions";

interface MobileNavProps {
  onClose: () => void;
}

const MENU_BUTTON_SELECTOR = "[aria-controls='mobile-navigation']";

export function MobileNav({ onClose }: MobileNavProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const handleHomeNavigation = useHomeNavigation();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        document
          .querySelector<HTMLButtonElement>(MENU_BUTTON_SELECTOR)
          ?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      if (panelRef.current?.contains(target)) {
        return;
      }
      // The toggle button handles its own click; ignore presses on it here so
      // the menu doesn't close and immediately reopen.
      if (target.closest(MENU_BUTTON_SELECTOR)) {
        return;
      }
      onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [onClose]);

  return (
    <motion.div
      ref={panelRef}
      id="mobile-navigation"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-b border-slate-900/5 bg-white shadow-card xl:hidden"
    >
      <nav aria-label="Mobile" className="container-page py-4">
        <ul className="flex flex-col gap-1">
          {siteConfig.nav.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => {
                  if (item.href === "/") {
                    handleHomeNavigation();
                  }
                  onClose();
                }}
                className="flex items-center justify-between rounded-2xl px-4 py-3 text-base font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-800 focus-visible:bg-emerald-50 focus-visible:ring-4 focus-visible:ring-emerald-500/20 focus-visible:outline-none"
              >
                {item.label}
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 text-slate-500"
                />
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-slate-100 pt-4">
          <AuthActions fullWidth onAction={onClose} />
        </div>
      </nav>
    </motion.div>
  );
}
