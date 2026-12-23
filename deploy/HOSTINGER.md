# Hosting DeckMyCar on your own hosting

This app is **not a static website**. It renders pages on the server, runs
server actions for the admin, exposes API routes, and gates `/admin` in a
proxy layer before any page code runs. It needs a **Node.js process** that
stays running.

That one requirement decides everything below.

---

## 1. Does your plan run Node.js?

In hPanel, open the website for `adddots.com` and look for **Advanced →
Node.js** (some plans call it "Node.js app" or show it under "Website").

- **The section exists** → follow section 2. Everything works.
- **No such section** → shared plans are PHP-only. See section 5 for the
  honest set of options; none of them is "upload it and it works".

You can also check over SSH, if your plan includes it:

```
ssh -p 65002 u123456789@your-server-ip
node --version
```

Node **20 or newer** is required. Node 18 will fail at startup.

---

## 2. Deploying from GitHub (what you are using)

Hostinger clones the repo, runs `npm install`, then `npm run build`, and
serves the result with `next start`. Two things make that work on their
servers:

**The build must use Webpack, not Turbopack.** Hostinger's build machines
run an older glibc, so Next cannot load its native SWC binary:

```
Attempted to load @next/swc-linux-x64-gnu, but an error occurred:
/lib64/libm.so.6: version `GLIBC_2.29' not found
```

It falls back to WebAssembly, and Turbopack refuses to build with WASM
bindings. The `build` script is therefore `next build --webpack`. Do not
change it back, or the deploy fails at exactly that point.

**`output: "standalone"` must stay off for this route.** Next warns that
`next start` does not work with a standalone build, and `next start` is what
the host runs. It is opt-in through `NEXT_STANDALONE=1`, which only
`npm run package` sets — see section 3 for that route.

### Environment variables

`NEXT_PUBLIC_*` values are inlined during the build, so they must exist when
Hostinger builds, not merely at runtime. They live in the committed
`.env.production`, which holds nothing secret.

Secrets are read at runtime and go in hPanel's Node.js environment panel:

| Variable | Value |
| --- | --- |
| `ADMIN_PASSWORD` | 8+ characters. Without it nobody can sign in to `/admin` at all. |
| `DMC_STORE_DIR` | Optional, but point it at a folder **outside** the application directory, or the next deploy wipes your orders. |

Then redeploy from the Hostinger panel. Jump to section 4 to check it.

---

## 3. Alternative: build locally and upload

On your own machine, in the project folder:

```
npm run package
```

That runs `next build` and writes **`deploy/bundle`** — about 24 MB holding
`server.js`, the trimmed `node_modules` the server actually needs, the
compiled app, and `public`. Nothing has to be installed on the host.

The build bakes in every `NEXT_PUBLIC_*` value, so set them **before**
building, not on the server:

| Variable | Value for this setup |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://deckmycar.adddots.com` |
| `NEXT_PUBLIC_BASE_PATH` | leave unset — the app owns the whole subdomain |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | your number, or unset to hide the button |

The packaging step deliberately deletes the development JSON store from the
bundle. Test orders and test discount codes must not travel to production.

---

### Upload and run

1. In hPanel, create the Node.js application for `deckmycar.adddots.com`.
2. Set the **application root** to the folder you upload into, and the
   **startup file** to `server.js`.
3. Upload everything inside `deploy/bundle` into that folder (File Manager's
   upload-and-extract of a zip is far quicker than dragging folders).
4. Set these environment variables in the Node.js panel:

   | Variable | Value |
   | --- | --- |
   | `ADMIN_PASSWORD` | a passphrase of 8+ characters. Without it nobody can sign in to `/admin` at all — the gate fails closed. |
   | `DMC_STORE_DIR` | optional. Defaults to `./data/runtime` beside the server. Point it at a folder outside the app directory so a redeploy cannot wipe your orders. |
   | `PORT` | usually set for you. The server reads it. |
   | `HOSTNAME` | `0.0.0.0`, or the host cannot reach the process. |

5. Start the application.

Point `deckmycar.adddots.com` at this application in hPanel's domain
settings. Because the app serves the whole subdomain, there is no proxy
rule and no `.htaccess` involved.

---

## 4. Check it worked, whichever route you took

In this order — each one catches a different failure:

1. `https://deckmycar.adddots.com` → the homepage, styled. Unstyled means
   `.next/static` did not upload.
2. `https://deckmycar.adddots.com/shop` → the catalogue. A 404 here with a
   working homepage means the host is treating it as a static site.
3. `https://deckmycar.adddots.com/admin` → redirects to a login page.
4. Place a test order, then check it appears in the admin, then **restart
   the app and check it is still there**. That last step is what proves the
   store directory is writable and persistent.
5. `https://adddots.com` → your existing site, untouched.

---

## 5. If the plan has no Node.js

There is no way to run this app on PHP-only hosting. The realistic options,
in the order I would consider them:

1. **Upgrade to a Hostinger plan with Node.js**, or to their VPS. The VPS is
   the usual answer for a Node app and gives you a persistent disk, which
   this app benefits from.
2. **Go back to a platform that runs Next.js for you.** Vercel is one;
   Netlify, Render, Railway and Fly.io all host Next.js. The app is not tied
   to any of them — `output: "standalone"` means it is a plain Node server.
3. **Static export** is *not* a workaround here. It would drop the admin,
   checkout, order tracking, search API and the `/admin` gate. What remains
   is a brochure of product pages with no way to buy anything.

---

## What self-hosting gains you

On Vercel the JSON store had no writable disk, so anything saved vanished
when the instance recycled. On your own server with a persistent folder,
orders and admin edits actually survive. That makes the development store
usable for a soft launch in a way it was not before.

It is still a single JSON file with no backups and no concurrent-write
safety. `docs/SETUP.md` §5.2 covers moving to Supabase, and that is still
the right step before the shop takes real money. But the gap between "demo"
and "small real shop" is much narrower here than it was on a serverless
host.
