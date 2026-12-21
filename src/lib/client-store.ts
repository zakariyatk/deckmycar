"use client";

/* =========================================================================
   Browser-persisted store
   -------------------------------------------------------------------------
   Cart, wishlist and recently-viewed live in localStorage so a guest can
   shop without an account. None of it is trusted: every order is re-priced
   on the server, so a tampered localStorage cannot change what anything
   costs.

   This is exposed as a React external store rather than as useState plus a
   hydration effect, which gives three things:

   - Server and client render the same empty snapshot, so there is no
     hydration mismatch, and no cascading re-render after mount.
   - Every component subscribing to a key updates together, in the same tab
     as well as across tabs.
   - getSnapshot returns a cached reference, so React can bail out of a
     render when nothing actually changed.
   ========================================================================= */

export const CART_KEY = "dmc.cart.v1";
export const WISHLIST_KEY = "dmc.wishlist.v1";
export const VIEWED_KEY = "dmc.viewed.v1";

/** Fired in this tab when we write, since `storage` only fires in others. */
const LOCAL_EVENT = "dmc:store-change";

/**
 * Parsed values, keyed by storage key. The cache is what makes getSnapshot
 * referentially stable — re-parsing JSON on every render would hand React a
 * new array each time and never let it bail out.
 */
const cache = new Map<string, unknown>();

/** Shared empty arrays, so the server snapshot is stable too. */
const EMPTY = new Map<string, unknown>();

function emptyFor<T>(key: string, fallback: T): T {
  if (!EMPTY.has(key)) EMPTY.set(key, fallback);
  return EMPTY.get(key) as T;
}

export function readStore<T>(key: string, fallback: T): T {
  const blank = emptyFor(key, fallback);
  if (typeof window === "undefined") return blank;
  if (cache.has(key)) return cache.get(key) as T;

  let value = blank;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed !== null && parsed !== undefined) value = parsed as T;
    }
  } catch {
    // Unreadable or blocked (private mode). Carry on with the empty value:
    // shopping still works for this page view, it just will not persist.
  }
  cache.set(key, value);
  return value;
}

/** Server snapshot. Always the shared empty value, never localStorage. */
export function serverStore<T>(key: string, fallback: T): T {
  return emptyFor(key, fallback);
}

export function writeStore<T>(key: string, value: T): void {
  cache.set(key, value);
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked. The in-memory cache still holds the value for
    // this session, so the cart does not vanish mid-visit.
  }
  window.dispatchEvent(new CustomEvent(LOCAL_EVENT, { detail: key }));
}

export function updateStore<T>(key: string, fallback: T, next: (prev: T) => T): void {
  writeStore(key, next(readStore(key, fallback)));
}

export function subscribeStore(onChange: () => void): () => void {
  function onStorage(event: StorageEvent) {
    // Another tab wrote. Drop our parsed copy so the next read re-parses.
    if (event.key === null) cache.clear();
    else cache.delete(event.key);
    onChange();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(LOCAL_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LOCAL_EVENT, onChange);
  };
}

/**
 * Subscribe/snapshot pair for "has the browser taken over from the server
 * render yet". Components use it to avoid flashing an empty cart before
 * localStorage has been read.
 */
export function subscribeNever(): () => void {
  return () => {};
}
export function hydratedSnapshot(): boolean {
  return true;
}
export function hydratedServerSnapshot(): boolean {
  return false;
}
