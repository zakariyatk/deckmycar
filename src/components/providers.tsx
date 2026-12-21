"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { dictionary, type Locale } from "@/lib/i18n/dictionary";
import type { CartLine, StoreSettings } from "@/lib/types";
import {
  CART_KEY,
  VIEWED_KEY,
  WISHLIST_KEY,
  hydratedServerSnapshot,
  hydratedSnapshot,
  readStore,
  serverStore,
  subscribeNever,
  subscribeStore,
  updateStore,
  writeStore,
} from "@/lib/client-store";
import { CheckIcon, CloseIcon } from "./ui/icons";

/* =========================================================================
   Client providers: locale, store settings, cart, wishlist, toasts.
   -------------------------------------------------------------------------
   Cart and wishlist live in localStorage so a guest can shop without an
   account. They are re-priced on the server at checkout, so a tampered
   localStorage cannot change what anything costs.
   ========================================================================= */

const MAX_VIEWED = 8;

/** Stable empty values: the snapshot functions must not allocate. */
const NO_CART: CartLine[] = [];
const NO_IDS: string[] = [];

/* --- Locale -------------------------------------------------------------- */

interface LocaleValue {
  locale: Locale;
  dict: (typeof dictionary)[Locale];
  dir: "ltr" | "rtl";
  setLocale: (next: Locale) => void;
}

const LocaleContext = createContext<LocaleValue | null>(null);

export function useLocale(): LocaleValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used inside <AppProviders>");
  return ctx;
}

/* --- Settings ------------------------------------------------------------ */

const SettingsContext = createContext<StoreSettings | null>(null);

export function useSettings(): StoreSettings {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside <AppProviders>");
  return ctx;
}

/* --- Toasts -------------------------------------------------------------- */

interface Toast {
  id: number;
  message: string;
  tone: "ok" | "info";
}

interface ToastValue {
  push: (message: string, tone?: Toast["tone"]) => void;
}

const ToastContext = createContext<ToastValue | null>(null);

export function useToast(): ToastValue {
  const ctx = useContext(ToastContext);
  if (!ctx) return { push: () => {} };
  return ctx;
}

/* --- Store (cart / wishlist / recently viewed) ---------------------------- */

interface StoreValue {
  /** False during the first client render, before localStorage is read. */
  ready: boolean;
  cart: CartLine[];
  cartCount: number;
  addToCart: (productId: string, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  isInCart: (productId: string) => boolean;

  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;

  recentlyViewed: string[];
  recordView: (productId: string) => void;

  /** Cart drawer / quick-view coordination. */
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <AppProviders>");
  return ctx;
}

/* --- Provider ------------------------------------------------------------ */

export function AppProviders({
  children,
  initialLocale,
  settings,
}: {
  children: ReactNode;
  initialLocale: Locale;
  settings: StoreSettings;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [cartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  // Read straight from the browser store. The server snapshot is empty, so
  // the markup React hydrates against matches what the server sent, and the
  // real values arrive without a second render pass of our own.
  const cart = useSyncExternalStore(
    subscribeStore,
    () => readStore<CartLine[]>(CART_KEY, NO_CART),
    () => serverStore<CartLine[]>(CART_KEY, NO_CART),
  );
  const wishlist = useSyncExternalStore(
    subscribeStore,
    () => readStore<string[]>(WISHLIST_KEY, NO_IDS),
    () => serverStore<string[]>(WISHLIST_KEY, NO_IDS),
  );
  const recentlyViewed = useSyncExternalStore(
    subscribeStore,
    () => readStore<string[]>(VIEWED_KEY, NO_IDS),
    () => serverStore<string[]>(VIEWED_KEY, NO_IDS),
  );

  // False on the server and during hydration, true thereafter. Components
  // use it to hold a skeleton rather than flash an empty cart.
  const ready = useSyncExternalStore(
    subscribeNever,
    hydratedSnapshot,
    hydratedServerSnapshot,
  );

  const push = useCallback((message: string, tone: Toast["tone"] = "ok") => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    // Cookie lets the server render the right lang/dir on the next request,
    // which avoids a flash of the wrong direction.
    document.cookie = `dmc_locale=${next}; path=/; max-age=31536000; samesite=lax`;
    const html = document.documentElement;
    html.lang = next;
    html.dir = next === "ar" ? "rtl" : "ltr";
    // Server components render from the cookie, so refresh to pick up the
    // new language for anything rendered on the server.
    router.refresh();
  }, [router]);

  const addToCart = useCallback((productId: string, quantity = 1) => {
    updateStore(CART_KEY, NO_CART, (prev) => {
      const existing = prev.find((l) => l.productId === productId);
      if (existing) {
        return prev.map((l) =>
          l.productId === productId
            ? { ...l, quantity: Math.min(99, l.quantity + quantity) }
            : l,
        );
      }
      return [...prev, { productId, quantity: Math.min(99, Math.max(1, quantity)) }];
    });
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    updateStore(CART_KEY, NO_CART, (prev) =>
      quantity <= 0
        ? prev.filter((l) => l.productId !== productId)
        : prev.map((l) =>
            l.productId === productId
              ? { ...l, quantity: Math.min(99, Math.floor(quantity)) }
              : l,
          ),
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    updateStore(CART_KEY, NO_CART, (prev) =>
      prev.filter((l) => l.productId !== productId),
    );
  }, []);

  const clearCart = useCallback(() => writeStore(CART_KEY, NO_CART), []);

  const toggleWishlist = useCallback((productId: string) => {
    updateStore(WISHLIST_KEY, NO_IDS, (prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [productId, ...prev],
    );
  }, []);

  const recordView = useCallback((productId: string) => {
    updateStore(VIEWED_KEY, NO_IDS, (prev) =>
      [productId, ...prev.filter((id) => id !== productId)].slice(0, MAX_VIEWED),
    );
  }, []);

  const localeValue = useMemo<LocaleValue>(
    () => ({
      locale,
      dict: dictionary[locale],
      dir: locale === "ar" ? "rtl" : "ltr",
      setLocale,
    }),
    [locale, setLocale],
  );

  const storeValue = useMemo<StoreValue>(
    () => ({
      ready,
      cart,
      cartCount: cart.reduce((n, l) => n + l.quantity, 0),
      addToCart,
      setQuantity,
      removeFromCart,
      clearCart,
      isInCart: (id) => cart.some((l) => l.productId === id),
      wishlist,
      toggleWishlist,
      isWishlisted: (id) => wishlist.includes(id),
      recentlyViewed,
      recordView,
      cartOpen,
      setCartOpen,
    }),
    [
      ready,
      cart,
      addToCart,
      setQuantity,
      removeFromCart,
      clearCart,
      wishlist,
      toggleWishlist,
      recentlyViewed,
      recordView,
      cartOpen,
    ],
  );

  return (
    <LocaleContext.Provider value={localeValue}>
      <SettingsContext.Provider value={settings}>
        <ToastContext.Provider value={{ push }}>
          <StoreContext.Provider value={storeValue}>
            {children}
            <ToastViewport toasts={toasts} onDismiss={(id) =>
              setToasts((prev) => prev.filter((t) => t.id !== id))
            } />
          </StoreContext.Provider>
        </ToastContext.Provider>
      </SettingsContext.Provider>
    </LocaleContext.Provider>
  );
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[90] flex flex-col items-center gap-2 px-4 sm:bottom-8"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="animate-fade-up pointer-events-auto flex items-center gap-3 rounded-full border border-line-2 bg-card/95 px-4 py-2.5 text-sm shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur"
        >
          <span
            className={
              t.tone === "ok"
                ? "flex h-5 w-5 items-center justify-center rounded-full bg-ok/20 text-ok"
                : "flex h-5 w-5 items-center justify-center rounded-full bg-info/20 text-info"
            }
          >
            <CheckIcon width={13} height={13} />
          </span>
          <span className="text-fg">{t.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="ms-1 text-faint transition-colors hover:text-fg"
            aria-label="Dismiss"
          >
            <CloseIcon width={14} height={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
