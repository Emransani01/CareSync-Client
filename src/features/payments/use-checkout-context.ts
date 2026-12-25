"use client";

import { useSyncExternalStore } from "react";

import {
  getCheckoutServerSnapshot,
  readCheckoutContext,
  subscribeCheckoutContext,
  type CheckoutContext,
} from "./checkout-context";

/** Hydration-safe access to the stored checkout context for this tab. */
export function useCheckoutContext(): CheckoutContext | null {
  return useSyncExternalStore(
    subscribeCheckoutContext,
    readCheckoutContext,
    getCheckoutServerSnapshot,
  );
}
