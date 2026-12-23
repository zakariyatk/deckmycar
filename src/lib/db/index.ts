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

export * from "./local-store";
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
  return [
    {
      key: "database",
      label: "Database (Supabase)",
      configured: isSupabaseConfigured(),
      detail: isSupabaseConfigured()
        ? "Connected. Orders and customers are persisted to Supabase."
        : storageIsEphemeral()
          ? "Not configured, and this host has no writable disk. The JSON store is in temporary storage: orders, admin edits and imports are LOST when the instance restarts, and two visitors can be served different data. Fine for a preview link, never for real orders."
          : storageInsideApp()
            ? `Not configured. The JSON store is writing to ${storageLocation()}, which is INSIDE the application folder — the next deploy replaces that folder and takes your orders with it. Set DMC_STORE_DIR to a path outside the app.`
            : `Not configured. The JSON store is writing to ${storageLocation()}, outside the application folder, so it survives a deploy. Still a single file with no backups: move to Supabase before taking real money.`,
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
      label: "Supplier APIs (AliExpress / CJdropshipping)",
      configured: false,
      detail:
        "Not implemented. Supplier fields are recorded per product and per order so fulfilment can be tracked by hand today, and the schema is ready for an API client later.",
    },
  ];
}
