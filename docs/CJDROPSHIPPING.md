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

- Places the supplier order from **Admin → Orders → (an order) → Supplier
  fulfilment**, with the customer's address.

- Re-checks cost and stock against CJ on demand: **Sync from CJ**, on the
  import screen.

- Reads a supplier order back — status and tracking number — with
  **Refresh from CJ** on the order.

**Not built yet:**

- **Anything automatic.** This host stops the app after five minutes
  without traffic, so a background job would simply never run. Sync is a
  button. If you want it scheduled, point an external cron at the site to
  keep it awake and press the button yourself — or move to a host that
  does not sleep.

## Sync

**Admin → Products → Import → Sync from CJ** re-checks every imported CJ
product and shows what moved.

What it changes, and what it will not:

- **Stock is applied.** If CJ has none, the product stops being orderable.
  Leaving that wrong sells something that cannot ship.
- **Supplier cost is applied**, including a fresh shipping quote. It is
  what CJ charges; our opinion does not come into it.
- **Your selling price is never touched.** An integration that re-prices a
  shop overnight is one nobody can trust. Where the new landed cost has
  overtaken your price, the report says so in red and leaves the decision
  with you.

A product CJ no longer returns is reported as missing rather than quietly
left alone: delisting is how a catalogue starts advertising things that
cannot be bought.

Run it before any push of marketing, and after any long gap. Supplier
prices move, and freight moves more.

## Fulfilment

Pressing **Send to CJdropshipping** on an order:

1. Picks out the lines CJ actually supplies. Anything else — a sample
   product, something you stock yourself — is skipped by name and reason,
   and the admin lists them so a mixed order is visibly half-fulfilled.
2. Asks CJ which shipping methods exist for that product to Qatar, and
   uses one. An invented method name is rejected by CJ.
3. Creates the order with our own reference as CJ's order number. Sending
   it twice returns the same order rather than making a second one.

**It is a button, not an automatic step.** With cash on delivery the money
arrives at the door, so buying the goods the moment an order appears would
fund every fake order anyone cares to place. Somebody looks first.

**The order is created unpaid.** CJ does not pick it until a person pays it
in My CJ. That is a second deliberate step, and the reason this integration
cannot spend your money on its own.

With `CJ_SANDBOX=1` the order goes to CJ's sandbox: it exists in their
system and will never be picked, packed or shipped. The admin says so on
the order rather than letting you believe something is on its way.

### Reading it back

**Refresh from CJ**, on an order already sent, asks CJ what has happened
to it. What it writes, and what it leaves alone:

- The **tracking reference** is filled in when CJ has one and you do not.
  An existing reference is never overwritten — you may have typed a better
  one in from an email.
- **Fulfilment only moves forward.** CJ reporting an earlier stage than
  the admin shows means a person knows something the API does not, and an
  integration should not argue with them.
- The **customer-facing order status is not touched.** What a customer is
  told their order is doing stays a decision you make.

A sandbox order never ships, so it will never grow a tracking number. That
is the sandbox working, not the integration failing.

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

---

## Reviews: what CJ returns, and why none of it goes on the storefront

CJ has a reviews endpoint, `GET /product/productComments`, taking `pid`,
`pageNum` and `pageSize`. It works, it costs no points, and it is wired up
read-only behind the admin session at `/api/admin/cj-comments?pid=...`.

It was tested against all twenty real products. Eight of them have reviews,
877 in total; the other twelve have none at all.

**They are not this shop's customers.** The data says so plainly:

- The reviewers are in Mexico, Ukraine, Korea, France, Brazil, Guatemala,
  Israel, Japan and Poland, writing in their own languages. None in Qatar.
- Usernames arrive pre-masked as `Z***w`, the marketplace convention.
- Each carries a `flagIconUrl` served from `aliyuncs.com`, Alibaba's CDN.
- They date from 2021 onward, years before this shop existed.
- They review the original seller's service. One thanks them for delivery
  "in 23 days" -- a shipping promise that is not ours to inherit.

So these are buyers of the supplier's own listing. Publishing them under
"Customer Reviews" on deckmycar.com would state that DeckMyCar's customers
wrote them, which is false, and inventing social proof is precisely what
consumer-protection law is written to catch. They must never be folded into
the shop's own star rating, and never emitted as `AggregateRating` in
structured data, where search engines require the rating to be the site's
own.

`src/lib/reviews.ts` therefore stays an empty list until real buyers write
real reviews, and product pages go on saying "No reviews yet".

Where they *are* worth reading is sourcing. A two-star review saying the
colour is wrong and the thing feels cheap is better intelligence than any
supplier description, and it costs nothing to check before listing a
product. That is an admin-side use, not a storefront one.
