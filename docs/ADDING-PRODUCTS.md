# Adding a product from AliExpress

End to end, for one product. Once you have done it twice it takes about
fifteen minutes, and most of that is writing the description.

The short version:

1. Pick a product that can actually reach Qatar in your stated window
2. Work out your price from the landed cost
3. Download the photos and the video
4. Rewrite the title, description and specs
5. Put one row in the CSV
6. Import, review the preview, commit
7. Check it on the storefront

---

## 1. Picking the product

Open the listing and check these before anything else. Most of your work is
wasted if the product fails here.

**Ships to Qatar, and from where.** Set the delivery country to Qatar on
the listing and look at the shipping options. A supplier shipping from a
UAE or Saudi warehouse reaches you in about a week; one shipping from China
takes two to four. Your storefront currently promises **2–4 weeks**, so a
China-warehouse product fits but leaves no slack, and a regional one is
comfortably inside it.

**Processing time.** Separate from shipping, and often buried. "Processing:
3–5 days" plus 20 days shipping is 25 days, not 20. This figure goes in
`supplier_lead_time_days` — it is private, and the admin shows it next to
each order so you can see which products threaten the window.

**Orders and rating as a signal, not a claim.** A listing with 5,000 orders
and 4.7 stars is a safer bet than a new one. Use that to decide what to
stock. **Do not put it on your site** — the importer rejects `rating`,
`reviews` and `units_sold` precisely because those numbers would be someone
else's, presented as yours.

**One variant per row.** If a product comes in three colours and you want
to sell all three, that is three rows with three slugs, or one row for the
variant you actually stock. The catalogue has no variant picker.

---

## 2. Working out the price

Landed cost is not the listing price:

```
  item price            38.00 QAR
  shipping to Qatar     12.00 QAR
  payment fees (~3%)     1.50 QAR
  ------------------------------
  landed cost           51.50 QAR   → supplier_cost_qar
```

Then set a selling price you can defend. A common range is 2.2× to 3× the
landed cost, which has to absorb returns, the delivery fee you charge if it
does not cover the courier, and the orders that go wrong.

```
  landed cost           51.50 QAR
  selling price        149.00 QAR   → price
  margin                97.50 QAR   (shown to you in the import preview)
```

**`compare_at_price` is for a price the product genuinely sold at**, not a
number invented to make the discount look good. If you have never sold it
higher, leave the column blank. The importer rejects any was-price that is
not above the selling price, so a fake discount cannot get through by
accident — but a plausible-looking one you type deliberately would, and
that is on you, not the software.

---

## 3. Photos

### Ask first

The photos on a listing belong to the supplier. Many are glad for resellers
to use them — it sells their product too — but it is not automatic, and
some listings use images the supplier themselves took from a brand. Message
the supplier and ask. One sentence, and it takes a day.

While you are asking, ask whether they have a clean image pack. Most
serious suppliers do, and it is better than anything you can scrape.

### Getting them

On the listing, right-click each gallery image → **Save image as**. Take
four or five: the main shot, one in context, one showing scale, one of the
detail that justifies the price.

Skip the images with Chinese text baked in, the "HOT SALE" badges and the
five-star graphics. They look like what they are.

### Preparing them

- **Square crop.** The grid displays squares; anything else gets cropped
  where you did not choose.
- **About 1200×1200.** Next.js resizes on the fly, but it has to fetch your
  original first — a 4 MB photo displayed at 560px is 4 MB of someone's
  mobile data.
- **JPEG** for photographs. WebP if your tool exports it.

### Naming and placing them

Save into `public/products/` using the product slug:

```
  public/products/dashmate-pro-1.jpg     ← main image, used on cards
  public/products/dashmate-pro-2.jpg
  public/products/dashmate-pro-3.jpg
```

Lower case, hyphens, no spaces. They are served at `/products/...`, which
is exactly what goes in the CSV.

---

## 4. Video

Same rule as photos, more firmly: **ask the supplier before using their
video.** A video is more obviously theirs than a product shot, and more
likely to carry their branding.

AliExpress has no download button. The video file itself is served as plain
`.mp4`, so once you have permission:

1. Open the listing in Chrome and press **F12** for developer tools
2. Go to the **Network** tab and click **Media** in the filter row
3. Press play on the product video
4. A `.mp4` request appears — right-click it → **Copy** → **Copy link
   address**
5. Paste that into a new tab to download the file

Then trim it. Supplier videos often run a minute with music and text
overlays; ten to twenty seconds showing the product working is better, and
keep it under about 5 MB. The gallery never autoplays, so the file only
costs someone who presses play — but on mobile data that is a real cost.

Save it as `public/products/dashmate-pro.mp4`.

**What you cannot do:** paste the AliExpress video page URL, or a YouTube
link, into the `video` column. Both are rejected. The page plays a file it
serves itself; an embedded player would load a third-party script, and its
tracking, onto every product page of a shop that collects names, phone
numbers and addresses.

---

## 4b. Check the specs against the photos

The supplier's title is marketing, not a datasheet. One charger came
through titled "Car Charger 200W Super Multifunctional"; its own product
photo, in large red type, said **60W**, twice, with a per-brand
fast-charge table topping out at 22.5W. It was listed at 200W until the
photos were downloaded and actually looked at.

So before writing a line of copy, open the images. The supplier's own
artwork usually carries the real figures, and where it disagrees with
the title, believe the artwork. Where neither is legible, leave the
number out: a listing that does not mention wattage still sells, while
one that claims three times the real figure comes back as a refund and
a bad review.

Expect the photos themselves to be supplier marketing collateral with
English text burned in, some of it broken, and some showing bundles the
listing does not include. Pick the cleanest shot as the first image,
because that is the card everyone sees.

## 5. Writing the copy

This is the part that makes the difference, and the part most dropshipping
stores skip.

**Title.** Supplier titles are keyword soup:

> *4K Dual Lens Dash Cam Car DVR WiFi GPS Night Vision 24H Parking Monitor
> Loop Recording Camera Recorder for Car Accessories*

Write what it is:

> *DashMate Pro 4K Dual Dash Camera*

**Description.** Do not paste theirs. Thousands of stores have the same
paragraph, the English is usually poor, and search engines treat duplicated
copy as worthless. Three or four sentences of your own, about what it does
for the person buying it, beats three hundred of theirs.

**Features.** Four to six short lines, separated by `|`. Facts, not
adjectives.

**Specs.** Straight off their spec table, `Label: Value` separated by `|`.
This is the one place copying is right — you want their numbers exactly.

**Fitment.** Only what the supplier states:

- Works in any car → `universal`, and put their note in `fitment_note`
- Fits named models → `vehicle_specific`, and list every one in
  `fitment_vehicles` as `Make Model YYYY-YYYY`
- They do not say → leave both blank, and it records as `unspecified`

The importer rejects `vehicle_specific` with no vehicles listed, and
rejects a vehicle it cannot parse. Compatibility is the claim most likely
to cause a return and a one-star review, so it is never guessed.

---

## 6. The CSV row

Download the template from **Admin → Products → Import → Download CSV
template**. It always matches what the importer accepts.

A completed row, with the public columns first:

| Column | Value |
| --- | --- |
| `name` | DashMate Pro 4K Dual Dash Camera |
| `name_ar` | داش ميت برو كاميرا 4K مزدوجة |
| `category` | car-electronics |
| `brand` | DashMate |
| `price` | 149 |
| `compare_at_price` | *(blank)* |
| `short_description` | Front and cabin 4K recording with night vision. |
| `description` | *your three or four sentences* |
| `features` | 4K front, 1080p cabin \| Night vision \| 24-hour parking monitor \| Loop recording |
| `specs` | Resolution: 4K \| Storage: up to 128GB \| Power: 12V |
| `fitment_kind` | universal |
| `fitment_note` | Any 12V vehicle with a windscreen mount |
| `images` | /products/dashmate-pro-1.jpg \| /products/dashmate-pro-2.jpg |
| `video` | /products/dashmate-pro.mp4 |
| `stock` | in_stock |

And the private ones, which never reach a customer's browser:

| Column | Value |
| --- | --- |
| `supplier_name` | Shenzhen Example Electronics |
| `supplier_sku` | DM-4K-DUAL-01 |
| `supplier_url` | https://aliexpress.com/item/... |
| `supplier_cost_qar` | 51.50 |
| `supplier_lead_time_days` | 5 |

Leave `id` and `slug` blank — both are generated from the name, and the
generated id is what you reuse later to update this product.

---

## 7. Import it

**Admin → Products → Import**, upload the CSV, press **Check this file**.

Read the preview rather than skipping it. It shows, per row: what would be
created or updated, the price, **your margin**, the fitment type, and any
warnings — a missing image, a cost above the selling price, an image host
that will not load.

If any row has an error, nothing is imported. That is deliberate: a
half-imported catalogue is worse than none.

Then **Import 1 product**.

---

## 8. Check it on the storefront

Open the product page and confirm:

- the video plays and the photos show, with thumbnails beneath
- the price and any discount read correctly
- the compatibility line says what the supplier says, no more
- the Arabic name appears when you switch to العربية

Then add it to the cart and reach checkout, to see the delivery fee and
window for a real area.

---

## Doing it in bulk

Once the first one works, the pattern is: collect ten products into one
spreadsheet, download and name all the photos in one sitting, import the
lot in a single file. The preview tells you about all ten at once, and a
rejected row names its own problem.

**Import about five rows at a time.** The Hostinger instance this runs on is
small. Ten rows of CJ products in one file reliably took the preview down
with "Something went wrong — no changes were saved"; the same ten, split
into two files of five, went through without complaint. Nothing is lost
when it happens, because nothing is written until you press import, but it
wastes the preparation. Five is comfortable.

Keep the spreadsheet. When you need to change a price later, edit that row
and re-import with the same `id` — the importer replaces the product. Note
that an update **replaces the whole row**, so a column you leave out is
cleared, not kept.

---

## What never goes in

Worth repeating, because these are the ones that cause real damage:

- **Sales figures, ratings and reviews.** Counted from your own orders and
  your own customers, or not shown. The importer refuses the columns.
- **A was-price the product never sold at.** A manufactured discount.
- **Compatibility the supplier did not state.** The expensive one: it
  causes returns, chargebacks and reviews that say the shop lied.
- **Supplier identity.** Name, SKU, URL and cost are stored for you and
  stripped from everything sent to a browser. That is enforced in code, not
  by remembering.
