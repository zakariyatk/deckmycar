# DeckMyCar — setup and go-live

This document is the honest list of what works today, what is deliberately
switched off, and what has to be done before the store can take real money
from real customers.

---

## 1. Running it locally

```bash
npm install
cp .env.example .env.local   # then edit it, see below
npm run dev                  # http://localhost:3000
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run build` | Production build. Type-checks as part of the build. |
| `npm start` | Serves the production build. |
| `npm run typecheck` | `tsc --noEmit` on its own. |
| `npm run lint` | Next.js lint. |

---

## 2. Environment variables

Everything lives in `.env.local`, which is gitignored. Nothing secret is ever
stored in the database or sent to the browser.

| Variable | Required | What happens without it |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | For production | Canonical URLs, Open Graph and the sitemap fall back to `http://localhost:3000`. |
| `ADMIN_PASSWORD` | Yes, to open the admin | `/admin/login` says no passphrase is configured and nobody can sign in. Minimum 8 characters. |
| `NEXT_PUBLIC_SUPABASE_URL` | For production | The app uses the local JSON store instead. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For production | As above. |
| `SUPABASE_SERVICE_ROLE_KEY` | For production | As above. **Server-only — never prefix it with `NEXT_PUBLIC_`.** |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | No | The WhatsApp button and every enquiry link are hidden rather than pointing at a number that is not yours. Can also be set from Admin → Settings. |
| `PAYMENT_PROVIDER` | For card payments | Card and Apple Pay stay disabled at checkout. |
| `PAYMENT_PUBLIC_KEY` | For card payments | As above. |
| `PAYMENT_SECRET_KEY` | For card payments | As above. Server-only. |

Admin → Settings shows the live state of all four integrations, read from the
environment at request time. It reports what is actually configured; it never
claims a connection that does not exist.

---

## 3. What is real today

- **The whole storefront.** Catalogue, filtering, sorting, search, quick view,
  cart, wishlist, recently viewed, checkout, order confirmation, order
  tracking and guest order history all work end to end.
- **Server-side pricing.** Every order is re-priced from the catalogue on the
  server. The browser cannot dictate a price, a delivery fee or a discount.
- **Cash on delivery.** A real, completable payment method.
- **The admin.** Dashboard, orders, products (with supplier cost and margin),
  customers, marketing and settings, all reading and writing real records.
- **Discount codes.** Created in the admin, validated server-side at checkout.
- **Arabic and RTL.** Full second language with `dir="rtl"`, set by cookie and
  rendered server-side.
- **SEO.** Per-page metadata, Open Graph, `sitemap.xml`, `robots.txt`, and
  Organization / WebSite / Product / BreadcrumbList / ItemList / FAQPage
  structured data.

## 4. What is deliberately switched off

These are not missing features — they are features that would be dishonest to
present as working, so the UI says so instead of pretending.

| Thing | Why it is off | What turns it on |
| --- | --- | --- |
| Card / Apple Pay | No gateway is connected. Checkout **refuses** a card order rather than appearing to collect payment. | Connect a Qatar-capable gateway and set the `PAYMENT_*` variables. See §6. |
| WhatsApp button | No number is configured. A button that opens a chat with nobody is worse than no button. | Set the number in Admin → Settings. |
| Free delivery | `freeDeliveryThreshold` is `null`, so no free-delivery claim appears anywhere. | Set a threshold in Admin → Settings — only once courier rates actually allow it. |
| Star ratings and reviews | There are no reviews. Products say "No reviews yet" and no `aggregateRating` is emitted in structured data. | Reviews from delivered orders. Never seed them. |
| Best sellers by sales | `unitsSold` is a genuine figure counted from delivered orders, and it is 0. | The list is admin-curated until real sales exist. |
| Supplier API sync | Not implemented. | Supplier fields and the schema are ready; an API client has to be written. |
| Tax | Qatar does not levy VAT on retail goods at the time of writing. | Admin → Settings, if and when the business is registered to charge it. |

---

## 5. Before launch — required

### 5.1 Replace the admin gate

`src/lib/admin-auth.ts` is a **shared-passphrase development gate**. It is not
a user system: there is one secret, no per-person accounts, no revocation and
no audit trail.

`supabase/schema.sql` already defines the `admin_users` table and an
`is_admin()` function. Replace the passphrase gate with Supabase Auth against
those, and keep the check in `src/proxy.ts` so an unauthenticated request
never reaches a page that renders supplier costs or customer addresses.

### 5.2 Move off the local JSON store

The project exists and the schema is applied: **deckmycar**
(`sppgswyybemkowttdijd`), in the adddots organisation, Mumbai region, on
the free tier.

The app chooses its storage per call. With the three variables below set
it uses Supabase; without them it uses the JSON store, and the admin
dashboard says which is in force. There is no build flag and no code
change — set them, restart, and watch the dashboard.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://sppgswyybemkowttdijd.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_g-BVlfaWhPA6lS-PVLfiyw_1JRkv5ut` |
| `SUPABASE_SERVICE_ROLE_KEY` | from the Supabase dashboard — see below |

The service role key is in **Supabase → Project Settings → API keys →
service_role**. It bypasses row level security entirely, so it belongs in
the hosting panel and nowhere else: never in the repository, never with a
`NEXT_PUBLIC_` prefix, never in a browser.

#### What changes when you switch

**Products become rows.** Imported products are read from and written to
the database. The 35 seeded sample products still live in code and are
still switched off with one setting — they are demonstration data, not
inventory.

**Sample products become read-only.** On the JSON store an admin edit to
a sample product was stored as an override layered on top of code. In the
database a product is a row and the admin edits it directly, so there is
nothing to layer an override onto. Edits to real products work exactly as
before.

**Orders, customers, discounts, subscribers, banners, settings and the CJ
tokens all move.** Nothing is copied across automatically: anything
currently in the JSON store stays there. Copy `store.json` somewhere safe
before switching, and re-import your products from the CSV or from CJ.

#### Security, as it actually stands

Verified against the live project by querying as the `anon` role:
published products and categories are readable; `product_suppliers`,
`product_margins`, `orders`, `customers`, `supplier_credentials`,
`newsletter_subscribers` and `discount_codes` all return **zero rows**.

`product_margins` needed fixing to achieve that. It was a SECURITY
DEFINER view joining products to supplier costs, which would have handed
the anon role the cost of every product straight past the deliberate
absence of a policy on `product_suppliers`.

### 5.3 Replace the sample catalogue

Every seeded product has `isDemo: true`, and while Admin → Settings has
*Demo catalogue* switched on the storefront shows a notice telling visitors
the products are samples. Before launch:

- replace the 35 seed rows with real products you can actually supply;
- set each one's real supplier, SKU and landed cost;
- copy fitment from the supplier's specification, or leave it `unspecified` —
  the product page handles that case honestly and invites the customer to ask;
- set `isDemo: false`;
- switch *Demo catalogue* off.

### 5.4 Fill in the business details

In Admin → Settings: business name, registered legal name (leave blank until
the company is actually registered), support email, WhatsApp number, social
handles, delivery zones and fees.

The policy pages read from these settings, so they stay true as the settings
change. Re-read `/shipping-policy`, `/returns-policy`, `/terms` and
`/privacy-policy` before launch and confirm every commitment in them is one
the business can keep.

### 5.5 Error reporting

`src/app/(storefront)/error.tsx` and `src/app/admin/error.tsx` currently log to
the console. Wire them to a real reporter (Sentry or similar) so production
failures are seen.

---

## 6. Payment gateway

For Qatar, the realistic options are **Tap Payments**, **MyFatoorah** and
**QPay** (Qatar's national gateway, via a partner bank). All three support QAR,
Qatari cards, and Apple Pay.

The integration structure is in place:

- `StoreSettings.cardEnabled` / `applePayEnabled` gate the checkout UI.
- `isPaymentGatewayConfigured()` reads the `PAYMENT_*` variables.
- `createOrder()` in `src/lib/orders.ts` returns HTTP 503 with an honest
  message for `card` and `apple_pay` instead of creating an unpaid order.

To connect one:

1. Set `PAYMENT_PROVIDER`, `PAYMENT_PUBLIC_KEY`, `PAYMENT_SECRET_KEY`.
2. Implement the charge call in `createOrder()`, before the order is written.
3. Add the provider's webhook as a route under `src/app/api/` and have it move
   `paymentStatus` to `paid` or `failed`. Verify the webhook signature.
4. Switch `cardEnabled` on.

Do not switch `cardEnabled` on before step 2 — there is deliberately no toggle
for it in the admin, because a toggle would let the store collect card details
it cannot charge.

---

## 7. Deployment notes

- Set `NEXT_PUBLIC_SITE_URL` to the real origin, or canonical URLs, Open Graph
  tags and the sitemap will all point at localhost.
- The admin session cookie is marked `secure` automatically in production, so
  the site must be served over HTTPS.
- `next.config.ts` sets `X-Content-Type-Options`, `Referrer-Policy` and
  `X-Frame-Options`, and disables the `X-Powered-By` header.
- `data/runtime/` is gitignored and must not be deployed. Once Supabase is
  wired up it is not used at all.
- Add product photography. Products without an image render deterministic
  branded artwork and the page says photography is being prepared — honest,
  but photographs sell better.

### Deploying a preview to Vercel

The project needs no `vercel.json`; Next.js is detected automatically.

```
npm i -g vercel
vercel login
vercel link
vercel env add ADMIN_PASSWORD production
vercel env add NEXT_PUBLIC_SITE_URL production
vercel --prod
```

`vercel login` and the billing account are yours — nobody else can do that
step for you.

**What a preview deploy is and is not.** A serverless deployment has no
writable disk, so the local JSON store falls back to the instance's temp
directory. The storefront, cart, filters, search, Arabic/RTL and the admin
screens all work. But anything *saved* — an order, an admin edit, an import —
lives only in the instance that handled the request, and disappears when that
instance is recycled. The admin dashboard states this on the Setup status
panel whenever the fallback is in use.

That is fine for a link you send someone to look at. It is not somewhere to
take real orders. Before the store accepts money, do 5.2 (Supabase) and 5.1
(a real admin login). Until then, leave card payments switched off, and treat
a preview deploy as a demonstration of the shop rather than an open shop:
nothing on it should promise a customer that an order will be fulfilled.

---

## 8. Project layout

```
src/
  app/
    (storefront)/        shop, product, cart, checkout, order, policies
    admin/
      login/             passphrase gate
      (panel)/           dashboard, orders, products, customers, marketing, settings
    api/                 search, products, orders, discount, newsletter, admin/logout
    layout.tsx           fonts, metadata, providers, locale cookie
    sitemap.ts robots.ts
  components/
    admin/ cart/ content/ home/ layout/ product/ shop/ ui/
  data/
    categories.ts        the 10 categories
    products.ts          seed catalogue — server-only, carries supplier data
  lib/
    admin/               session check + server actions
    db/                  data access; local JSON store today, Supabase next
    i18n/                EN + AR dictionary
    catalog.ts           the only gate between internal and public product shapes
    orders.ts            server-side pricing and order creation
    product-overrides.ts admin edits layered over the seed catalogue
  proxy.ts               gates /admin and /api/admin
supabase/schema.sql      tables, RLS, place_order(), triggers
```

### The one rule worth knowing

`PublicProduct = Omit<Product, "supplier">`, and `toPublic()` in
`src/lib/catalog.ts` is the only place that conversion happens. `data/products.ts`
and `catalog.ts` both import `server-only`, so an accidental client import is a
build error rather than a silent leak. If you add a new way to read products,
route it through `toPublic()`.
