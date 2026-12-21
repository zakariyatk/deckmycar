"use client";

import { readStore, serverStore, writeStore } from "./client-store";

/* =========================================================================
   Guest order history
   -------------------------------------------------------------------------
   Orders can be placed without an account, so the browser keeps a list of
   the orders it has placed: the opaque id (which is the capability needed
   to view an order) plus the short reference for display.

   This is per-device by design. Once Supabase Auth is connected, a signed-in
   customer's orders should come from the database instead, and this list
   becomes a fallback for guest checkouts.

   It goes through the shared client store so reads are cached and
   referentially stable, which is what lets a component subscribe to it with
   useSyncExternalStore.
   ========================================================================= */

export const ORDERS_KEY = "dmc.orders.v1";
const MAX = 40;

export interface RememberedOrder {
  id: string;
  reference: string;
  at: string;
}

const NONE: RememberedOrder[] = [];

export function listRememberedOrders(): RememberedOrder[] {
  const value = readStore<RememberedOrder[]>(ORDERS_KEY, NONE);
  return Array.isArray(value) ? value : NONE;
}

/** Server snapshot: a browser-only list is empty until the browser says so. */
export function noRememberedOrders(): RememberedOrder[] {
  return serverStore<RememberedOrder[]>(ORDERS_KEY, NONE);
}

export function rememberOrder(order: { id: string; reference: string }): void {
  if (typeof window === "undefined") return;
  const existing = listRememberedOrders().filter((o) => o.id !== order.id);
  writeStore(
    ORDERS_KEY,
    [{ ...order, at: new Date().toISOString() }, ...existing].slice(0, MAX),
  );
}
