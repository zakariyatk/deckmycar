import "server-only";

import { accessSync, constants, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/* =========================================================================
   Where the local JSON store lives
   -------------------------------------------------------------------------
   In development that is ./data/runtime, which is gitignored and survives
   restarts.

   On a serverless host (Vercel, Lambda and friends) the deployment is
   read-only apart from the system temp directory, so writing there would
   throw EROFS and a customer would hit a 500 at checkout. Rather than fail,
   the store falls back to the temp directory — but that copy is per-instance
   and disappears when the instance is recycled, which is not somewhere real
   orders can live.

   So the fallback is not silent. `storageIsEphemeral()` is true whenever it
   is in use, the admin dashboard says so in plain words, and docs/SETUP.md
   lists moving to Supabase as a launch requirement. The point is that the
   site stays usable as a demo without ever pretending the data is safe.
   ========================================================================= */

export interface StoreLocation {
  root: string;
  file: string;
  /** True when writes go to temp storage that will not survive. */
  ephemeral: boolean;
}

/**
 * Where the store goes, in order of preference.
 *
 * 1. DMC_STORE_DIR, if set. An explicit choice always wins.
 * 2. In production, the home directory as the host reports it. A git
 *    deploy replaces the application folder, so anything written inside it
 *    is lost — silently, which is the worst way to lose an order.
 *
 *    Note that "home" is whatever the host sets. On Hostinger it is the
 *    site's own folder, not the account root, so the store lands at
 *    <domain>/.deckmycar/store. Deploys leave it alone, which is the point,
 *    but deleting or recreating the website in the panel would take it
 *    with them. Set DMC_STORE_DIR to an absolute path elsewhere if that
 *    matters to you.
 * 3. In development, ./data/runtime, where it is easy to inspect and
 *    delete, and where no deploy is going to tread on it.
 *
 * Production defaulting outside the app rather than inside it is the point:
 * getting this wrong costs real orders, so the safe path is the one that
 * needs no configuration.
 */
const CONFIGURED_ROOT = process.env.DMC_STORE_DIR?.trim();

function defaultRoot(): string {
  if (CONFIGURED_ROOT) return path.resolve(CONFIGURED_ROOT);
  if (process.env.NODE_ENV === "production") {
    const home = os.homedir();
    // os.homedir() can return "" on an oddly configured host.
    if (home) return path.join(home, ".deckmycar", "store");
  }
  return path.join(process.cwd(), "data", "runtime");
}

const PROJECT_ROOT = defaultRoot();
const TEMP_ROOT = path.join(os.tmpdir(), "deckmycar-store");

let resolved: StoreLocation | null = null;

export function storeLocation(): StoreLocation {
  if (resolved) return resolved;

  try {
    mkdirSync(PROJECT_ROOT, { recursive: true });
    accessSync(PROJECT_ROOT, constants.W_OK);
    resolved = {
      root: PROJECT_ROOT,
      file: path.join(PROJECT_ROOT, "store.json"),
      ephemeral: false,
    };
  } catch {
    try {
      mkdirSync(TEMP_ROOT, { recursive: true });
    } catch {
      // Even temp is unavailable; reads still work from the seeded defaults
      // and writes will surface their own error.
    }
    resolved = {
      root: TEMP_ROOT,
      file: path.join(TEMP_ROOT, "store.json"),
      ephemeral: true,
    };
  }

  return resolved;
}

/**
 * True when the store is running on throwaway storage: anything saved —
 * orders, admin edits, imported products — is lost when the instance is
 * recycled, and two requests may be served by instances that disagree.
 */
export function storageIsEphemeral(): boolean {
  return storeLocation().ephemeral;
}

/**
 * True when the store sits inside the application directory, where a
 * git-based deploy replaces the folder and takes the orders with it. The
 * admin says so, because the failure is silent otherwise: everything works
 * until the next deploy, and then the orders are simply gone.
 */
export function storageInsideApp(): boolean {
  const { root, ephemeral } = storeLocation();
  if (ephemeral) return false;
  const rel = path.relative(process.cwd(), root);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

/** Where the store is actually writing. Shown in the admin. */
export function storageLocation(): string {
  return storeLocation().root;
}
