# DeckMyCar

> Deck out your car.

A premium automotive accessories store for the Qatar market — built with
Next.js 16, React 19, TypeScript and Tailwind CSS v4.

Prices in QAR, Qatari addressing (area / zone / street / building), cash on
delivery, English and Arabic with full RTL, and a dropshipping back office that
keeps supplier cost and SKU strictly server-side.

```bash
npm install
cp .env.example .env.local    # set ADMIN_PASSWORD at minimum
npm run dev                   # http://localhost:3000
```

The admin is at `/admin`.

**Read [`docs/SETUP.md`](docs/SETUP.md) before deploying.** It lists what is
real, what is deliberately switched off, and what has to be done before the
store can take money from real customers.

---

## What's in it

**Storefront** — homepage with rotating announcements, hero, 10 categories,
trending, best sellers, brand story and newsletter; shop with faceted filtering
and sorting driven entirely by the URL; product pages with gallery, fitment,
specs, delivery estimates and related products; cart, wishlist, quick view,
recently viewed, search with suggestions; guest checkout, order confirmation
and order tracking.

**Admin** — dashboard counted from real records; order management with
timeline, fulfilment state and courier tracking; product management showing
supplier cost and margin; customers; discount codes and promo banner;
settings for business details, Qatar delivery zones, payment methods, WhatsApp
and language.

**Qatar specifics** — QAR formatting in both languages, +974 mobile validation,
area-based delivery zones with server-calculated fees, cash on delivery, Arabic
with `dir="rtl"` set server-side from a cookie.

**SEO** — per-page metadata targeting Qatar search terms, Open Graph,
`sitemap.xml`, `robots.txt` that keeps crawlers out of faceted URLs, and
Organization / WebSite / Product / BreadcrumbList / ItemList / FAQPage
structured data.

---

## How it is built to stay honest

This is the part worth reading, because several things in the code exist
specifically to stop the store claiming more than it can do.

- **Supplier data cannot reach the browser.** `PublicProduct` is
  `Omit<Product, "supplier">` and `toPublic()` is the single conversion point.
  `data/products.ts` and `lib/catalog.ts` import `server-only`, so a client
  import is a build error. The Supabase schema puts supplier rows in their own
  table with no anonymous policy at all.
- **Prices are decided on the server.** `createOrder()` re-prices every line
  from the catalogue and recalculates delivery from the chosen area. The
  browser sends ids and quantities.
- **Card payments refuse rather than pretend.** With no gateway configured,
  a card order returns 503 with an explanation instead of creating an unpaid
  order. There is no admin toggle to switch card payments on, because a toggle
  would let the store collect details it cannot charge.
- **No invented social proof.** `lib/reviews.ts` is deliberately empty.
  Products show "No reviews yet", star ratings render nothing rather than a row
  of grey stars, and `aggregateRating` is omitted from structured data until
  real reviews exist. `unitsSold` is counted from delivered orders only.
- **No free-delivery claim** unless a threshold is actually configured.
- **No invented WhatsApp number.** Unset, every WhatsApp affordance is hidden.
- **No invented fitment.** A product whose supplier has not stated what it fits
  says exactly that and offers to check, rather than guessing.
- **Sample data is labelled.** Every seed product is `isDemo: true` and the
  storefront carries a dismissible notice while the catalogue is sample data.

---

## Stack

| | |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack) |
| UI | React 19, TypeScript 5.7 strict |
| Styling | Tailwind CSS v4 (`@theme` tokens), logical properties throughout for RTL |
| Fonts | Sora (display), Inter (body), Noto Sans Arabic |
| Data | Local JSON store in development; Supabase schema ready in `supabase/schema.sql` |
| Auth | Shared-passphrase gate for development — replace before launch |

## Licence

Private and unlicensed. All rights reserved.

## Listing your own products

`docs/ADDING-PRODUCTS.md` walks through one product end to end: choosing it,
pricing it, getting the photos and video, writing the copy, and importing
it. `public/products/README.md` covers where media files live.
