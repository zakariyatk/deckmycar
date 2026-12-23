import { cp, mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/* =========================================================================
   Packages the standalone build into deploy/bundle, ready to upload.
   -------------------------------------------------------------------------
   `next build` with output: "standalone" writes .next/standalone, holding
   server.js and only the node_modules the server actually needs. It does
   NOT copy `public` or `.next/static`, because on a CDN-backed host those
   are served separately. On a single Node host they have to sit beside the
   server, so this script puts them where server.js expects them.

   Run: npm run package
   Then upload everything in deploy/bundle to the host and start server.js.
   ========================================================================= */

const root = process.cwd();
const standalone = path.join(root, ".next", "standalone");
const out = path.join(root, "deploy", "bundle");

async function exists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

if (!(await exists(standalone))) {
  console.error(
    'No .next/standalone folder. Run "next build" first, with output: "standalone" set in next.config.ts.',
  );
  process.exit(1);
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

// The server itself, plus its trimmed node_modules.
await cp(standalone, out, { recursive: true });

// `next build` sweeps the project's data/ folder into the standalone
// output. That is the development JSON store: test orders, test customers
// and any discount codes tried out locally. None of it belongs in a
// production upload, and shipping it would put invented records in front
// of real customers. The server recreates the folder, empty, on first write.
await rm(path.join(out, "data"), { recursive: true, force: true });

// Static assets. server.js serves these from alongside itself.
await cp(path.join(root, ".next", "static"), path.join(out, ".next", "static"), {
  recursive: true,
});

if (await exists(path.join(root, "public"))) {
  await cp(path.join(root, "public"), path.join(out, "public"), { recursive: true });
}

// A start script, so the host does not need to guess the entry point.
await writeFile(
  path.join(out, "start.sh"),
  [
    "#!/bin/sh",
    "# Starts the DeckMyCar server. PORT is set by most Node hosts; 3000 is",
    "# the fallback. HOSTNAME must be 0.0.0.0 or the host cannot reach it.",
    'export HOSTNAME="${HOSTNAME:-0.0.0.0}"',
    'export PORT="${PORT:-3000}"',
    'exec node server.js',
    "",
  ].join("\n"),
  "utf8",
);

await writeFile(
  path.join(out, "README.txt"),
  [
    "DeckMyCar — production bundle",
    "",
    "Upload the whole contents of this folder to the host, then run:",
    "",
    "    node server.js",
    "",
    "or use start.sh. The server needs Node.js 20 or newer.",
    "",
    "Environment variables the server reads at runtime:",
    "",
    "  ADMIN_PASSWORD   required to be able to sign in to /admin at all",
    "  DMC_STORE_DIR    where the JSON store is written; defaults to",
    "                   ./data/runtime next to the server",
    "",
    "NEXT_PUBLIC_* variables are baked in at build time, not read here.",
    "",
    "Do not upload .env.local: set variables in the host's own panel.",
    "",
  ].join("\n"),
  "utf8",
);

console.log(`Bundle ready: ${path.relative(root, out)}`);
