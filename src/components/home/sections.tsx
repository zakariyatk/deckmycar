import Link from "next/link";
import type { Dict } from "@/lib/i18n/dictionary";
import type { StoreSettings } from "@/lib/types";
import { buttonClass } from "../ui/primitives";
import { HeadsetIcon, ShieldIcon, SparkleIcon, TruckIcon } from "../ui/icons";

/* =========================================================================
   Why DeckMyCar
   -------------------------------------------------------------------------
   Four claims the business can actually keep. Note what is NOT here: no
   "lowest price guaranteed", no "same-day delivery", no warranty promise.
   Each card's wording is hedged to what a new dropshipping store can deliver
   on day one.
   ========================================================================= */

export function WhySection({ dict }: { dict: Dict }) {
  const cards = [
    { icon: <SparkleIcon width={21} height={21} />, title: dict.why.curated, body: dict.why.curatedBody },
    { icon: <TruckIcon width={21} height={21} />, title: dict.why.delivery, body: dict.why.deliveryBody },
    { icon: <ShieldIcon width={21} height={21} />, title: dict.why.checkout, body: dict.why.checkoutBody },
    { icon: <HeadsetIcon width={21} height={21} />, title: dict.why.support, body: dict.why.supportBody },
  ];

  return (
    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
      {cards.map((card) => (
        <div
          key={card.title}
          className="group relative overflow-hidden rounded-[14px] border border-line bg-card p-6 transition-colors duration-300 hover:border-line-2"
        >
          {/* Accent hairline that lights on hover */}
          <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/0 to-transparent transition-all duration-500 group-hover:via-gold/60" />

          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl border border-line-2 bg-ink-2 text-gold">
            {card.icon}
          </div>
          <h3 className="text-[15.5px] leading-snug">{card.title}</h3>
          <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">{card.body}</p>
        </div>
      ))}
    </div>
  );
}

/* =========================================================================
   Promotional banner
   ========================================================================= */

export function PromoBanner({ dict }: { dict: Dict }) {
  return (
    <section className="relative isolate overflow-hidden rounded-[18px] border border-line">
      <div className="absolute inset-0 -z-10 bg-ink-2">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(90% 120% at 15% 10%, rgba(217,164,65,0.18) 0%, rgba(217,164,65,0) 58%)," +
              "radial-gradient(70% 100% at 90% 90%, rgba(90,169,230,0.1) 0%, rgba(90,169,230,0) 60%)",
          }}
        />
        {/* Diagonal speed lines, very low contrast */}
        <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <pattern
              id="promo-lines"
              width="22"
              height="22"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-24)"
            >
              <line x1="0" y1="0" x2="0" y2="22" stroke="#ffffff" strokeOpacity="0.03" strokeWidth="1.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#promo-lines)" />
        </svg>
      </div>

      <div className="flex flex-col items-start gap-7 px-6 py-14 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-14 lg:py-20">
        <div className="max-w-xl">
          <p className="eyebrow mb-4">{dict.tagline}</p>
          <h2 className="text-[clamp(1.7rem,4vw,2.9rem)] leading-[1.08]">
            {dict.sections.promoHeadline}
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-muted">
            {dict.sections.promoSub}
          </p>
        </div>
        <Link href="/shop" className={buttonClass("primary", "lg", "shrink-0")}>
          {dict.sections.promoCta}
        </Link>
      </div>
    </section>
  );
}

/* =========================================================================
   Brand story
   ========================================================================= */

export function BrandStory({
  dict,
  settings,
}: {
  dict: Dict;
  settings: StoreSettings;
}) {
  const zones = settings.deliveryZones.length;

  return (
    <section className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16">
      <div>
        <p className="eyebrow mb-4">{dict.footer.about}</p>
        <h2 className="text-[clamp(1.6rem,3.6vw,2.6rem)] leading-[1.1]">
          {dict.sections.brandStory}
        </h2>
        <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted">
          {dict.sections.brandStoryBody}
        </p>
        <Link href="/about" className={buttonClass("secondary", "md", "mt-8")}>
          {dict.footer.about}
        </Link>
      </div>

      {/* Facts, not boasts. Every figure here is something we can point at. */}
      <dl className="grid grid-cols-2 gap-3.5">
        <Stat label={dict.shop.category} value="10" />
        <Stat label={dict.footer.market} value="QA" />
        <Stat label={dict.product.delivery} value={String(zones)} suffix={dict.checkout.area} />
        <Stat label={dict.checkout.paymentMethod} value="QAR" />
      </dl>
    </section>
  );
}

function Stat({
  label,
  value,
  suffix,
}: {
  label: string;
  value: string;
  suffix?: string;
}) {
  return (
    <div className="rounded-[14px] border border-line bg-card p-5">
      <dd className="font-display text-[clamp(1.6rem,3vw,2.1rem)] font-semibold leading-none text-gold">
        {value}
        {suffix ? (
          <span className="ms-1.5 align-middle font-sans text-[11px] font-normal uppercase tracking-[0.14em] text-faint">
            {suffix}
          </span>
        ) : null}
      </dd>
      <dt className="mt-2.5 text-[12px] leading-snug text-muted">{label}</dt>
    </div>
  );
}
