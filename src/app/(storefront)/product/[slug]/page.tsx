import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Gallery } from "@/components/product/gallery";
import { BuyBox } from "@/components/product/buy-box";
import { ProductGrid } from "@/components/product/product-grid";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { JsonLd } from "@/components/ui/json-ld";
import {
  EmptyState,
  Notice,
  SectionHeading,
  StarRating,
} from "@/components/ui/primitives";
import { ChevronRight, InfoIcon, StarIcon, TruckIcon } from "@/components/ui/icons";

import { productBySlug, ratingsFor, relatedProducts } from "@/lib/catalog";
import { getRatingSummary, reviewsForProduct } from "@/lib/reviews";
import { withoutDeliveryTalk } from "@/lib/supplier-reviews";
import { readSettings } from "@/lib/db";
import { getDict } from "@/lib/server-locale";
import { breadcrumbJsonLd, productJsonLd } from "@/lib/seo";
import { formatDate, money } from "@/lib/format";
import { catalogueSlugs } from "@/lib/catalog-store";
import { CATEGORY_BY_SLUG } from "@/data/categories";
import { zoneEta } from "@/lib/settings";

export async function generateStaticParams() {
  return (await catalogueSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await productBySlug(slug);
  if (!product) return { title: "Product not found" };

  const category = CATEGORY_BY_SLUG.get(product.category);

  return {
    title: `${product.name} — ${category?.name ?? "Car Accessories"} Qatar`,
    description: `${product.shortDescription} Buy online in Qatar for ${product.price.toFixed(0)} QAR with delivery across the country.`,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      type: "website",
      title: `${product.name} | DeckMyCar`,
      description: product.shortDescription,
      url: `/product/${product.slug}`,
      images: product.images.length ? product.images : undefined,
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await productBySlug(slug);
  if (!product) notFound();

  const { locale, dict } = await getDict();
  const settings = await readSettings();
  const category = CATEGORY_BY_SLUG.get(product.category);
  const rating = getRatingSummary(product.id);
  const reviews = reviewsForProduct(product.id);
  // Shipping talk is about the supplier's courier, not ours, and a shopper
  // skimming the page will read "came in 2 weeks" as a promise from us.
  const shownSupplierReviews = withoutDeliveryTalk(product.supplierReviews);
  // Everything below the fold is server-rendered, but BuyBox is a client
  // component, and handing it the product serialises the whole object into
  // the page -- supplier image URLs included. Strip them: the markup needs
  // positions, not addresses.
  const { supplierReviews: _rawSupplierReviews, ...productForClient } = product;
  void _rawSupplierReviews;
  const related = await relatedProducts(product, 4);
  const relatedRatings = ratingsFor(related);

  const name = locale === "ar" ? product.nameAr || product.name : product.name;
  const categoryLabel =
    locale === "ar" ? category?.nameAr ?? product.category : category?.name ?? product.category;

  return (
    <>
      <JsonLd data={productJsonLd(product, rating, settings)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: dict.nav.home, path: "/" },
          { name: dict.shop.title, path: "/shop" },
          { name: category?.name ?? "", path: `/category/${product.category}` },
          { name: product.name, path: `/product/${product.slug}` },
        ])}
      />

      <div className="shell py-8 lg:py-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-7">
          <ol className="flex flex-wrap items-center gap-1.5 text-[12px] text-faint">
            <Crumb href="/">{dict.nav.home}</Crumb>
            <Sep />
            <Crumb href="/shop">{dict.shop.title}</Crumb>
            <Sep />
            <Crumb href={`/category/${product.category}`}>{categoryLabel}</Crumb>
            <Sep />
            <li className="truncate text-muted">{name}</li>
          </ol>
        </nav>

        {/* Main */}
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-14 xl:grid-cols-[minmax(0,1fr)_minmax(0,480px)]">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <Gallery
              images={product.images}
              video={product.video}
              name={name}
              slug={product.slug}
              category={product.category}
            />
          </div>

          <div className="flex flex-col gap-6">
            <div>
              <Link
                href={`/category/${product.category}`}
                className="font-display text-[10.5px] uppercase tracking-[0.18em] text-gold transition-colors hover:text-gold-bright"
              >
                {categoryLabel}
              </Link>
              <h1 className="mt-3 text-[clamp(1.5rem,3.4vw,2.2rem)] leading-tight">{name}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="text-[13px] text-muted">
                  {dict.product.brandLabel}:{" "}
                  <Link
                    href={`/shop?brand=${encodeURIComponent(product.brand)}`}
                    className="text-fg transition-colors hover:text-gold"
                  >
                    {product.brand}
                  </Link>
                </span>
                <span className="text-[13px] text-faint">
                  {dict.product.sku}: {product.id.toUpperCase()}
                </span>
                <StarRating summary={rating} emptyLabel={dict.product.noReviews} />
              </div>
            </div>

            {product.isDemo ? (
              <Notice tone="warn" icon={<InfoIcon width={16} height={16} />} title={dict.product.demoNotice}>
                {dict.product.demoNoticeBody}
              </Notice>
            ) : null}

            <p className="text-[15px] leading-relaxed text-muted">
              {locale === "ar"
                ? product.shortDescriptionAr || product.shortDescription
                : product.shortDescription}
            </p>

            <BuyBox product={{ ...productForClient, supplierReviews: [] }} />
          </div>
        </div>

        {/* ---- Detail sections ---- */}
        <div className="mt-16 grid gap-10 lg:mt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-14 xl:grid-cols-[minmax(0,1fr)_minmax(0,480px)]">
          <div className="space-y-12">
            <Panel id="description" title={dict.product.description}>
              <p className="text-[15px] leading-[1.75] text-muted">{product.description}</p>
            </Panel>

            {product.features.length > 0 ? (
              <Panel id="features" title={dict.product.keyFeatures}>
                <ul className="space-y-3">
                  {product.features.map((f) => (
                    <li key={f} className="flex gap-3 text-[14.5px] leading-relaxed text-muted">
                      <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                      {f}
                    </li>
                  ))}
                </ul>
              </Panel>
            ) : null}

            {product.specs.length > 0 ? (
              <Panel id="specs" title={dict.product.specifications}>
                <dl className="overflow-hidden rounded-xl border border-line">
                  {product.specs.map((s, i) => (
                    <div
                      key={s.label}
                      className={`grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-4 px-4 py-3 ${
                        i % 2 === 0 ? "bg-card" : "bg-card-2"
                      }`}
                    >
                      <dt className="text-[13.5px] text-faint">{s.label}</dt>
                      <dd className="text-[13.5px] text-fg">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>
            ) : null}

            {/* Reviews — genuinely empty until customers write them. */}
            <Panel
              id="reviews"
              title={
                rating.count > 0
                  ? `${dict.product.reviews} (${rating.count})`
                  : dict.product.reviews
              }
            >
              {reviews.length === 0 ? (
                shownSupplierReviews.length > 0 ? (
                  <p className="text-[13px] leading-snug text-muted">
                    {dict.product.noReviewsShort}
                  </p>
                ) : (
                  <EmptyState
                    icon={<StarIcon width={20} height={20} fillLevel={0} />}
                    title={dict.product.noReviews}
                    body={dict.product.noReviewsBody}
                  />
                )
              ) : (
                <ul className="space-y-5">
                  {reviews.map((r) => (
                    <li key={r.id} className="rounded-xl border border-line bg-card p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-[14px]">{r.authorName}</span>
                        <span className="text-[12px] text-faint">
                          {formatDate(r.createdAt, locale)}
                        </span>
                      </div>
                      <div className="mt-2 inline-flex text-gold">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <StarIcon key={i} width={14} height={14} fillLevel={i < r.rating ? 1 : 0} />
                        ))}
                      </div>
                      {r.title ? <p className="mt-2 text-[14px]">{r.title}</p> : null}
                      <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{r.body}</p>
                    </li>
                  ))}
                </ul>
              )}

              {/* The supplier's own buyers. Kept in their own block, after
                  the real ones, and never counted into the rating above:
                  these people bought from the supplier, not from us. */}
              {shownSupplierReviews.length > 0 ? (
                <div
                  className={
                    reviews.length > 0
                      ? "mt-8 border-t border-line pt-6"
                      : "mt-5"
                  }
                >
                  <h3 className="font-display text-[15px] text-fg">
                    {dict.product.supplierReviews} ({shownSupplierReviews.length})
                  </h3>
                  <p className="mt-1.5 text-[12.5px] leading-snug text-faint">
                    {dict.product.supplierReviewsNote}
                  </p>
                  <ul className="mt-4 space-y-3">
                    {shownSupplierReviews.slice(0, 20).map(({ review: r, index }) => (
                      <li key={index} className="rounded-xl border border-line bg-card/60 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex text-gold">
                            {[0, 1, 2, 3, 4].map((n) => (
                              <StarIcon
                                key={n}
                                width={13}
                                height={13}
                                fillLevel={n < r.rating ? 1 : 0}
                              />
                            ))}
                          </span>
                          <span className="text-[11.5px] text-faint">
                            {[r.country, r.date.slice(0, 4)].filter(Boolean).join(" · ")}
                          </span>
                        </div>
                        <p
                          lang="und"
                          className="mt-2 text-[13.5px] leading-relaxed text-muted"
                        >
                          {r.text}
                        </p>
                        {r.images?.length ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {r.images.map((_src, n) => (
                              // Through our own proxy, so the supplier's
                              // hostname never reaches the browser. Plain
                              // img: next/image would need their host in
                              // remotePatterns, which puts it back in the
                              // markup.
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                key={n}
                                src={`/api/review-image?p=${encodeURIComponent(product.id)}&r=${index}&i=${n}`}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                width={84}
                                height={84}
                                className="size-21 rounded-lg border border-line object-cover"
                              />
                            ))}
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Panel>
          </div>

          {/* Delivery */}
          <aside className="space-y-4">
            <Panel id="delivery" title={dict.product.delivery}>
              <div className="overflow-hidden rounded-xl border border-line">
                {settings.deliveryZones.map((z, i) => (
                  <div
                    key={z.id}
                    className={`flex items-start justify-between gap-4 px-4 py-3.5 ${
                      i % 2 === 0 ? "bg-card" : "bg-card-2"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[13.5px] text-fg">
                        {locale === "ar" ? z.nameAr : z.name}
                      </p>
                      <p className="mt-0.5 text-[12px] text-faint">{zoneEta(z, locale)}</p>
                    </div>
                    <p className="shrink-0 font-display text-[13.5px] text-gold">
                      {money(z.feeQar, locale)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-2.5">
                <p className="flex gap-2.5 text-[12.5px] leading-relaxed text-muted">
                  <TruckIcon width={16} height={16} className="mt-px shrink-0 text-faint" />
                  {locale === "ar"
                    ? "رسوم التوصيل تُحتسب حسب منطقتك عند الدفع."
                    : "Delivery is charged by area and shown before you pay."}
                </p>
                {settings.freeDeliveryThreshold !== null ? (
                  <p className="text-[12.5px] text-ok">
                    {locale === "ar"
                      ? `توصيل مجاني للطلبات فوق ${money(settings.freeDeliveryThreshold, locale)}`
                      : `Free delivery over ${money(settings.freeDeliveryThreshold, locale)}`}
                  </p>
                ) : null}
                {product.stock === "preorder" ? (
                  <p className="text-[12.5px] text-info">
                    {locale === "ar"
                      ? "هذا المنتج متاح للطلب المسبق، وسنؤكد موعد الشحن قبل الخصم."
                      : "This item is on pre-order. We'll confirm a dispatch date before taking payment."}
                  </p>
                ) : null}
              </div>
            </Panel>
          </aside>
        </div>

        {/* Related */}
        {related.length > 0 ? (
          <section className="mt-20">
            <SectionHeading title={dict.sections.relatedProducts} />
            <ProductGrid products={related} ratings={relatedRatings} />
          </section>
        ) : null}
      </div>

      <RecentlyViewed excludeId={product.id} />
    </>
  );
}

/* ------------------------------------------------------------------------ */

function Panel({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="mb-5 font-display text-[12px] uppercase tracking-[0.18em] text-gold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Crumb({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="transition-colors hover:text-gold">
        {children}
      </Link>
    </li>
  );
}

function Sep() {
  return (
    <li aria-hidden="true" className="flex items-center">
      <ChevronRight width={12} height={12} className="rtl:rotate-180" />
    </li>
  );
}
