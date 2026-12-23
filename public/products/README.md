# Product photos and videos

Files dropped in this folder are served from the site root under
`/products/`. A file saved here as `aurora-carplay-1.jpg` is reachable at
`https://deckmycar.adddots.com/products/aurora-carplay-1.jpg`, and that is
exactly what goes in the CSV.

Local paths are the simplest option you have: they skip the allowed-hosts
check in `next.config.ts` entirely, they cannot disappear when a supplier
rotates a URL, and they are served from the same machine as the page.

## Naming

Use the product slug and a number:

    aurora-carplay-1.jpg      first image, the one shown on cards
    aurora-carplay-2.jpg      second image
    aurora-carplay.mp4        the video, if there is one

Lower case, hyphens, no spaces. A space in a filename becomes `%20` in the
URL and is a steady source of broken images.

## In the CSV

    images,video
    /products/aurora-carplay-1.jpg | /products/aurora-carplay-2.jpg,/products/aurora-carplay.mp4

Several images in one cell, separated by `|`, in the order you want them
shown. One video per product.

## Before you upload

- **Resize.** A 4000px supplier photo is several megabytes and will be
  displayed at about 560px. Export at 1200×1200 or so. Next.js resizes on
  the fly but it still has to fetch the original first.
- **Square crops** suit the grid. Anything else is cropped to fit.
- **Keep videos short and small.** 10–20 seconds, under about 5 MB. The
  gallery never autoplays, so a large file only costs anyone who presses
  play — but it costs them on mobile data.
- **Check you are allowed to use them.** Supplier photos belong to the
  supplier. Many are happy for resellers to use their listing images; some
  are not. Ask before you publish, not after.

## A note on where this folder lives

These files are part of the deployment: they are committed to the
repository and uploaded with the app. That is fine for tens or low hundreds
of photos. Past that the repository gets heavy and every deploy carries all
of them again — move to Supabase Storage or a separate media folder at that
point, and add the host to `images.remotePatterns` in `next.config.ts`.
