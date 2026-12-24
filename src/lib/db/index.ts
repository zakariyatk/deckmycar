import "server-only";

/* =========================================================================
   Data access entry point
   -------------------------------------------------------------------------
   The storefront and admin talk to this module only. It currently resolves
   to the local JSON store so everything is testable without credentials.

   Supabase is NOT wired up yet, and nothing in this codebase pretends it is.
   `isSupabaseConfigured()` reports the truth, and the admin shows that state
   on the Settings screen. See supabase/schema.sql for the tables to create
   and docs/SETUP.md for the switch-over steps.
   ========================================================================= */

/* -------------------------------------------------------------------------
   Which store is in use
   -------------------------------------------------------------------------
   Both adapters present the same functions. The choice is made per call
   rather than at import, so setting the environment variables and
   restarting is all it takes to switch — and so a misconfiguration shows
   up as "running on the JSON store" in the admin rather than as a crash.

   Listed one by one on purpose. A wildcard re-export would have made it
   impossible to see, from here, what the storage layer actually is.
   ------------------------------------------------------------------------- */

import * as localStore from "./local-store";
import * as supabaseStore from "./supabase-store";
import { describeServiceKey } from "./supabase-store";
export { describeServiceKey };

export type {
  CjStoredAuth,
  ImportOutcome,
  ProductOverride,
} from "./local-store";

import {
  storageInsideApp,
  storageIsEphemeral,
  storageLocation,
} from "./store-path";
export { storageInsideApp, storageIsEphemeral, storageLocation };

/**
 * True only when all three Supabase env vars are present. The service role
 * key is server-only and must never be prefixed with NEXT_PUBLIC_.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

/** Which payment providers have credentials configured. */
/** True when a CJdropshipping API key is present in the server environment. */
export function isCjDropshippingConfigured(): boolean {
  return Boolean(process.env.CJ_API_KEY?.trim());
}

export function isPaymentGatewayConfigured(): boolean {
  return Boolean(
    process.env.PAYMENT_PROVIDER &&
      process.env.PAYMENT_PUBLIC_KEY &&
      process.env.PAYMENT_SECRET_KEY,
  );
}

export interface IntegrationStatus {
  key: string;
  label: string;
  configured: boolean;
  detail: string;
}

/** Drives the admin "what still needs configuring" panel. Reports facts only. */
export function integrationStatuses(): IntegrationStatus[] {
  // A service-role key that is not one fails at checkout, not at start-up.
  // Saying so here turns a 500 on the till into a sentence on this screen.
  const keyCheck = isSupabaseConfigured() ? describeServiceKey() : null;
  const keyProblem = keyCheck && !keyCheck.ok ? keyCheck.detail : null;

  return [
    {
      key: "database",
      label: "Database (Supabase)",
      configured: isSupabaseConfigured() && !keyProblem,
      detail: isSupabaseConfigured()
        ? keyProblem
          ? `Supabase is configured but the key is wrong, so every write will be refused. ${keyProblem}`
          : "Connected. Orders and customers are persisted to Supabase."
        : storageIsEphemeral()
          ? "Not configured, and this host has no writable disk. The JSON store is in temporary storage: orders, admin edits and imports are LOST when the instance restarts, and two visitors can be served different data. Fine for a preview link, never for real orders."
          : storageInsideApp()
            ? `Not configured. The JSON store is writing to ${storageLocation()}, which is INSIDE the application folder — the next deploy replaces that folder and takes your orders with it. Set DMC_STORE_DIR to a path outside the app.`
            : `Not configured. The JSON store is writing to ${storageLocation()}, outside the application folder, so it survives a deploy, and the previous 10 versions are kept beside it. Those copies are on the same disk, so they cover a bad import, not a lost server: move to Supabase before taking real money.`,
    },
    {
      key: "payments",
      label: "Card payments",
      configured: isPaymentGatewayConfigured(),
      detail: isPaymentGatewayConfigured()
        ? `Provider "${process.env.PAYMENT_PROVIDER}" configured.`
        : "Not configured. Card and Apple Pay are disabled at checkout. Connect a Qatar-capable gateway (Tap, MyFatoorah, QPay or similar) and set PAYMENT_* env vars.",
    },
    {
      key: "whatsapp",
      label: "WhatsApp",
      configured: Boolean(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER),
      detail: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER
        ? "Number set. The floating button and enquiry links are live."
        : "No number set. The WhatsApp button is hidden rather than linking nowhere.",
    },
    {
      key: "suppliers",
      label: "Supplier API (CJdropshipping)",
      configured: isCjDropshippingConfigured(),
      detail: isCjDropshippingConfigured()
        ? process.env.CJ_SANDBOX === "0"
          ? "Connected in LIVE mode. Orders created at CJ are real. They are created unpaid — nothing is charged until someone pays them in My CJ."
          : "Connected in sandbox mode. Products and prices are real; orders go to CJ's sandbox and are not fulfilled. Set CJ_SANDBOX=0 when you are ready for real orders."
        : "Not configured. Set CJ_API_KEY to search CJ's catalogue, import products and place supplier orders. Until then, products are added by CSV and orders are placed by hand.",
    },
  ];
}

/** The adapter in force for this call. */
function store() {
  return isSupabaseConfigured() ? supabaseStore : localStore;
}

export const readSettings: typeof localStore.readSettings = (...args) =>
  (store().readSettings as typeof localStore.readSettings)(...args);
export const writeSettings: typeof localStore.writeSettings = (...args) =>
  (store().writeSettings as typeof localStore.writeSettings)(...args);
export const listOrders: typeof localStore.listOrders = (...args) =>
  (store().listOrders as typeof localStore.listOrders)(...args);
export const findOrderByReference: typeof localStore.findOrderByReference = (...args) =>
  (store().findOrderByReference as typeof localStore.findOrderByReference)(...args);
export const findOrderById: typeof localStore.findOrderById = (...args) =>
  (store().findOrderById as typeof localStore.findOrderById)(...args);
export const insertOrder: typeof localStore.insertOrder = (...args) =>
  (store().insertOrder as typeof localStore.insertOrder)(...args);
export const updateOrder: typeof localStore.updateOrder = (...args) =>
  (store().updateOrder as typeof localStore.updateOrder)(...args);
export const appendOrderTimeline: typeof localStore.appendOrderTimeline = (...args) =>
  (store().appendOrderTimeline as typeof localStore.appendOrderTimeline)(...args);
export const listCustomers: typeof localStore.listCustomers = (...args) =>
  (store().listCustomers as typeof localStore.listCustomers)(...args);
export const upsertCustomer: typeof localStore.upsertCustomer = (...args) =>
  (store().upsertCustomer as typeof localStore.upsertCustomer)(...args);
export const listDiscounts: typeof localStore.listDiscounts = (...args) =>
  (store().listDiscounts as typeof localStore.listDiscounts)(...args);
export const findDiscount: typeof localStore.findDiscount = (...args) =>
  (store().findDiscount as typeof localStore.findDiscount)(...args);
export const saveDiscount: typeof localStore.saveDiscount = (...args) =>
  (store().saveDiscount as typeof localStore.saveDiscount)(...args);
export const recordDiscountUse: typeof localStore.recordDiscountUse = (...args) =>
  (store().recordDiscountUse as typeof localStore.recordDiscountUse)(...args);
export const deleteDiscount: typeof localStore.deleteDiscount = (...args) =>
  (store().deleteDiscount as typeof localStore.deleteDiscount)(...args);
export const listImportedProducts: typeof localStore.listImportedProducts = (...args) =>
  (store().listImportedProducts as typeof localStore.listImportedProducts)(...args);
export const saveImportedProducts: typeof localStore.saveImportedProducts = (...args) =>
  (store().saveImportedProducts as typeof localStore.saveImportedProducts)(...args);
export const setSupplierReviews: typeof localStore.setSupplierReviews = (...args) =>
  (store().setSupplierReviews as typeof localStore.setSupplierReviews)(...args);
export const deleteImportedProduct: typeof localStore.deleteImportedProduct = (...args) =>
  (store().deleteImportedProduct as typeof localStore.deleteImportedProduct)(...args);
export const readCjAuth: typeof localStore.readCjAuth = (...args) =>
  (store().readCjAuth as typeof localStore.readCjAuth)(...args);
export const writeCjAuth: typeof localStore.writeCjAuth = (...args) =>
  (store().writeCjAuth as typeof localStore.writeCjAuth)(...args);
export const clearCjAuth: typeof localStore.clearCjAuth = (...args) =>
  (store().clearCjAuth as typeof localStore.clearCjAuth)(...args);
export const listSubscribers: typeof localStore.listSubscribers = (...args) =>
  (store().listSubscribers as typeof localStore.listSubscribers)(...args);
export const addSubscriber: typeof localStore.addSubscriber = (...args) =>
  (store().addSubscriber as typeof localStore.addSubscriber)(...args);
export const removeSubscriber: typeof localStore.removeSubscriber = (...args) =>
  (store().removeSubscriber as typeof localStore.removeSubscriber)(...args);
export const listBanners: typeof localStore.listBanners = (...args) =>
  (store().listBanners as typeof localStore.listBanners)(...args);
export const saveBanner: typeof localStore.saveBanner = (...args) =>
  (store().saveBanner as typeof localStore.saveBanner)(...args);
export const listProductOverrides: typeof localStore.listProductOverrides = (...args) =>
  (store().listProductOverrides as typeof localStore.listProductOverrides)(...args);
export const saveProductOverride: typeof localStore.saveProductOverride = (...args) =>
  (store().saveProductOverride as typeof localStore.saveProductOverride)(...args);
export const clearProductOverride: typeof localStore.clearProductOverride = (...args) =>
  (store().clearProductOverride as typeof localStore.clearProductOverride)(...args);
