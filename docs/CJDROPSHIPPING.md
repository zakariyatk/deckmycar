# CJdropshipping integration

Written against the published API 2.0 documentation:
<https://developers.cjdropshipping.cn/en/api/api2/>

## What it does today

**Built and working:**

- Authenticates against CJ, caching tokens in the server-side store. CJ's
  tokens last 180 days and the token endpoint allows one call per second,
  so re-authenticating per request would rate-limit the shop within a page
  load. Tokens are refreshed a day before expiry, not after a failure.
- Searches CJ's catalogue from **Admin → Products → Import**.
- Turns a chosen CJ product into an import row and hands it to the ordinary
  import preview.
- Reports its own state honestly on the admin dashboard: not configured,
  sandbox, or live.

**Not built yet:**

- **Placing supplier orders automatically** when a customer orders. The
  client function exists and is tested in shape (`cjCreateOrder`), but
  nothing calls it — you still place orders in My CJ by hand.
- **Price and stock sync.** Nothing notices when CJ changes a price or runs
  out. Re-check your costs regularly until this exists.

## Configuration

| Variable | Meaning |
| --- | --- |
| `CJ_API_KEY` | From My CJ → Authorization → API. Server-only. |
| `CJ_SANDBOX` | Orders go to CJ's sandbox unless this is exactly `0`. |
| `CJ_FX_TO_QAR` | Multiplier from CJ's currency to QAR. A number you maintain. |
| `CJ_DEFAULT_MARKUP` | Suggested selling price as a multiple of landed cost. |

Set these in hPanel's Node.js environment panel, not in the repository: the
API key is a credential and the repository is public.

With no key set, the store behaves exactly as it did before — CSV imports,
manual fulfilment — and says so in the admin.

## Three deliberate decisions

**Orders are never paid automatically.** CJ's `createOrderV2` accepts
`payType: 2`, which pays from your CJ balance in the same request. This
integration never sends it. Orders are created unpaid and a person pays
them in My CJ. An integration that can spend money without a human in the
loop turns a bug, or a fraudulent order on the storefront, into a bill.

**Sandbox is the default.** `CJ_SANDBOX` must be set to exactly `0` to
place real orders. The unsafe direction has to be chosen on purpose.

**A supplier gets no shortcut past the checks.** CJ products are mapped
into the same raw rows a CSV produces and run through the same validator.
So the rules hold identically: no invented vehicle compatibility, no
imported ratings or sales figures, no was-price that was never charged.

## What the mapper will not decide for you

- **Category.** CJ's taxonomy is not yours. You choose, per search.
- **Fitment.** CJ returns no vehicle compatibility, so every imported
  product is `unspecified`. Never infer "fits Land Cruiser" from a title.
- **Copy.** Title, description, features and specs are yours to write. The
  mapper strips the worst keyword stuffing from the title so the preview is
  readable, and leaves the rest blank on purpose.
- **A discount.** No `compare_at_price` is ever emitted.

## Currency

CJ quotes in your CJ account's currency, normally USD; the shop sells in
QAR. `CJ_FX_TO_QAR` is the multiplier and **it is a number you maintain,
not a live feed**. A rate drifting 5% against you quietly eats a fifth of a
typical margin, so check it before a large import. Every converted price is
shown in the preview before anything is listed.

## Images

Imported rows point at CJ's own image URLs. Those will not render: the host
is not in `images.remotePatterns`, and supplier CDNs rotate URLs. The
import preview warns about this per row.

Download the photos and re-host them under `public/products/` — see
`public/products/README.md`. Supplier photos belong to the supplier; ask
before publishing them.

## Testing it

1. Set `CJ_API_KEY`, leave `CJ_SANDBOX=1`, restart.
2. Admin → Dashboard: the supplier row should say "Connected in sandbox
   mode".
3. Admin → Products → Import: search for something, pick a category, press
   Prepare on a result.
4. Copy the prepared JSON into the paste box, press "Check this file", and
   read the preview. It will warn about the CJ image host and the missing
   fitment data — both correct.
5. Import it, then look at the product on the storefront.

Only after an order has been placed by hand and arrived correctly is it
worth considering `CJ_SANDBOX=0`.
