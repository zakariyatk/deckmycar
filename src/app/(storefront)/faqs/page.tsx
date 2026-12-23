import type { Metadata } from "next";
import Link from "next/link";
import { readSettings } from "@/lib/db";
import { money } from "@/lib/format";
import { faqJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/ui/json-ld";
import { ContentPage, SideCard } from "@/components/content/prose";
import type { StoreSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "FAQs — Delivery, returns and fitment in Qatar",
  description:
    "Answers to the questions we are asked most: delivery times and fees across Qatar, cash on delivery, returns, warranty and whether a part will fit your car.",
  alternates: { canonical: "/faqs" },
};

interface Faq {
  q: string;
  a: string;
}

/**
 * Written as plain question/answer pairs so the same text drives both the
 * visible page and the FAQPage structured data. Nothing is claimed here that
 * the shipping and returns policies do not also say.
 */
function faqs(settings: StoreSettings): Faq[] {
  const zones = settings.deliveryZones;
  const cheapest = zones.length
    ? zones.reduce((a, b) => (a.feeQar <= b.feeQar ? a : b))
    : null;

  return [
    {
      q: "Do you deliver across Qatar?",
      a: `Yes. We deliver to every area of Qatar — Doha, Al Rayyan, Al Wakrah, Umm Salal, Al Khor, Al Shamal, Al Shahaniya, Dukhan and Mesaieed among them. We do not ship outside Qatar.`,
    },
    {
      q: "How much does delivery cost?",
      a: cheapest
        ? `The fee depends on your area and starts at ${money(cheapest.feeQar)}. ${zones
            .map((z) => `${z.name}: ${money(z.feeQar)}, ${z.etaDays}`)
            .join(". ")}. The exact fee is shown at checkout before you confirm.`
        : "The fee is shown at checkout before you confirm.",
    },
    {
      q: "Is delivery free?",
      a:
        settings.freeDeliveryThreshold === null
          ? "No. Every order is charged the delivery fee for its zone. We would rather say so than advertise free delivery we cannot fund."
          : `Orders with a goods subtotal of ${money(settings.freeDeliveryThreshold)} or more are delivered free within all our zones.`,
    },
    {
      q: "How long will my order take?",
      a: `We do not hold stock: each order is placed with our supplier when you order it, and ships from their warehouse overseas. The windows below are the total time from your order being confirmed to it arriving, not just the final leg inside Qatar. ${zones
        .map((z) => `${z.name}: ${z.etaDays}`)
        .join(". ")}. If an item is going to take materially longer, we contact you and offer to wait, swap it or cancel for a full refund.`,
    },
    {
      q: "Can I pay cash on delivery?",
      a: settings.codEnabled
        ? `Yes. Cash on delivery is available across Qatar${
            settings.codFee > 0
              ? `, with a handling fee of ${money(settings.codFee)} shown at checkout`
              : " at no extra charge"
          }. You pay the courier when your order arrives.`
        : "Cash on delivery is not currently available.",
    },
    {
      q: "Can I pay by card or Apple Pay?",
      a: settings.cardEnabled
        ? "Yes. Card payments are handled by our payment provider; we never see or store your card details."
        : "Not yet. Rather than collect card details through a route we cannot complete, those options are switched off at checkout. Cash on delivery is available in the meantime, and this page will change the day card payments go live.",
    },
    {
      q: "Will this part fit my car?",
      a: "Each product page tells you what the supplier states. Universal items say so. Vehicle-specific items list the makes, models and year ranges the supplier covers. Where the supplier has not stated fitment, the page says fitment is not specified rather than guessing — ask us and we will check before you buy.",
    },
    {
      q: "Can I return something?",
      a: "Yes. You have 7 days from delivery to tell us you want to return an item, and a further 7 days to send it back. It must be unused, unfitted and in its original packaging. Faulty, damaged or wrong items are collected and refunded at our cost; a change of mind is returned at yours.",
    },
    {
      q: "How do I track my order?",
      a: "Your order has a reference beginning DMC-. The page you see after checkout is a live tracking page showing the stage your order has reached, and the courier's tracking reference once one has been issued. You can find it again under My Orders on the device you ordered from.",
    },
    {
      q: "Do your products come with a warranty?",
      a: "Items carry the manufacturer's warranty where one is offered, and the product page says so. Warranty does not cover wear and tear, accident damage, misuse or incorrect fitting. We will help you make a claim.",
    },
    {
      q: "Do you fit the accessories you sell?",
      a: "No, we sell parts rather than fitting them. Anything that wires into the vehicle's electrical system, lighting or safety equipment should be fitted by a competent person, and it is your responsibility to make sure what you fit is legal for road use in Qatar.",
    },
    {
      q: "Do I need an account to order?",
      a: "No. Checkout is guest-based, so there is no password to create or forget. Orders you place are remembered in your own browser so you can find them again from the same device.",
    },
  ];
}

export default async function FaqsPage() {
  const settings = await readSettings();
  const items = faqs(settings);

  return (
    <>
      <JsonLd data={faqJsonLd(items)} />
      <ContentPage
        title="Frequently Asked Questions"
        intro="Delivery, payment, returns and fitment — answered the same way we would answer them on the phone."
        aside={
          <>
            <SideCard title="Still stuck?">
              <p>
                If your question is not here, ask us. Include your order reference if you
                have one.
              </p>
              <p className="pt-2">
                <Link
                  href="/contact"
                  className="text-gold underline-offset-4 hover:underline"
                >
                  Contact us →
                </Link>
              </p>
            </SideCard>
            <SideCard title="Full policies">
              <p>
                <Link
                  href="/shipping-policy"
                  className="block py-0.5 hover:text-gold"
                >
                  Shipping policy →
                </Link>
                <Link href="/returns-policy" className="block py-0.5 hover:text-gold">
                  Return &amp; refund policy →
                </Link>
                <Link href="/terms" className="block py-0.5 hover:text-gold">
                  Terms &amp; conditions →
                </Link>
              </p>
            </SideCard>
          </>
        }
      >
        <div className="divide-y divide-line border-y border-line">
          {items.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-display text-[15px] leading-snug text-fg transition-colors hover:text-gold">
                {f.q}
                <span
                  aria-hidden="true"
                  className="mt-1 shrink-0 text-gold transition-transform duration-200 group-open:rotate-45"
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path
                      d="M7 1v12M1 7h12"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </summary>
              <p className="mt-3 max-w-2xl text-[14.5px] leading-[1.75] text-muted">
                {f.a}
              </p>
            </details>
          ))}
        </div>
      </ContentPage>
    </>
  );
}
