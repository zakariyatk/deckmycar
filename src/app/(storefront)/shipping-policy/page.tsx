import type { Metadata } from "next";
import { readSettings } from "@/lib/db";
import { money } from "@/lib/format";
import {
  Callout,
  ContentPage,
  LI,
  P,
  Section,
  SideCard,
  UL,
} from "@/components/content/prose";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shipping Policy — Delivery across Qatar",
  description:
    "DeckMyCar delivery zones, fees and timeframes across Qatar: Doha, Al Rayyan, Al Wakrah, Umm Salal, Al Khor, Al Shamal, Al Shahaniya, Dukhan and Mesaieed.",
  alternates: { canonical: "/shipping-policy" },
};

const UPDATED = "2026-12-20";

export default async function ShippingPolicyPage() {
  const settings = await readSettings();

  return (
    <ContentPage
      title="Shipping Policy"
      intro="Where we deliver in Qatar, what it costs and how long it takes."
      updated={UPDATED}
      aside={
        <>
          <SideCard title="Delivery fees">
            <ul className="space-y-3">
              {settings.deliveryZones.map((z) => (
                <li key={z.id} className="border-b border-line pb-3 last:border-0 last:pb-0">
                  <p className="text-fg">{z.name}</p>
                  <p className="mt-0.5 flex items-baseline justify-between gap-3">
                    <span className="font-display text-gold">{money(z.feeQar)}</span>
                    <span className="text-[12.5px] text-faint">{z.etaDays}</span>
                  </p>
                </li>
              ))}
            </ul>
          </SideCard>
          <SideCard title="Need a different arrangement?">
            <p>
              If your address is outside these zones, or you need delivery to a workshop
              or fitting centre, contact us before ordering and we will tell you
              honestly whether we can do it.
            </p>
          </SideCard>
        </>
      }
    >
      <Section heading="Where we deliver">
        <P>
          {settings.businessName} delivers within the State of Qatar only. We do not ship
          internationally, and we do not offer collection in person.
        </P>
        <P>
          The delivery fee is set by the area you choose at checkout. It is calculated on
          our server from the zone table below, not in your browser, so the amount you
          are shown is the amount you pay.
        </P>
      </Section>

      <Section heading="Fees and timeframes">
        <UL>
          {settings.deliveryZones.map((z) => (
            <LI key={z.id}>
              <span className="text-fg">{z.name}</span> — {money(z.feeQar)},{" "}
              {z.etaDays}.
            </LI>
          ))}
        </UL>
        <P>
          These windows are the <strong className="text-fg">total</strong> time from your
          order being confirmed to it reaching your door, in calendar days. They are not a
          courier figure with the supplier&apos;s handling time hidden behind them.
        </P>
      </Section>

      {settings.freeDeliveryThreshold === null ? (
        <Callout title="We do not offer free delivery">
          Every order is charged the delivery fee for its zone. We would rather say that
          plainly than advertise free delivery we cannot fund. If that changes, this page
          and the checkout will change with it.
        </Callout>
      ) : (
        <Section heading="Free delivery">
          <P>
            Orders with a goods subtotal of {money(settings.freeDeliveryThreshold)} or
            more are delivered free within all zones listed above. The subtotal is
            measured after any discount code and before the delivery fee itself.
          </P>
        </Section>
      )}

      <Section heading="Why it takes weeks, not days">
        <P>
          We do not hold stock. Each order is placed with our supplier at the moment you
          place it with us, and the item ships from their warehouse overseas. Most of the
          wait is international transit and customs clearance, not the final delivery
          inside Qatar.
        </P>
        <P>
          We would rather say that plainly than quote a few days and leave you wondering
          where your order is. If you need something urgently, this is not the right shop
          for that particular purchase, and we would rather you knew before paying.
        </P>
        <P>
          If an item is going to take materially longer than the window above, we will
          contact you on the number you gave at checkout and offer to wait, swap the item
          or cancel for a full refund.
        </P>
      </Section>

      <Section heading="Tracking your order">
        <P>
          Every order has a reference beginning <strong className="text-fg">DMC-</strong>.
          The confirmation page you see after checkout is a live tracking page — keep the
          link, or find it again under My Orders on the device you ordered from.
        </P>
        <P>
          Once the courier has issued a tracking reference it appears on that page. Until
          then the page shows the stage your order has actually reached, and nothing more
          specific than we genuinely know.
        </P>
      </Section>

      <Section heading="Failed deliveries">
        <P>
          Our courier attempts delivery during working hours and calls the number on the
          order first. If nobody is available, they will attempt a second delivery on the
          next working day at no extra cost. After a second failed attempt the order is
          returned to us and refunded less the delivery fee already incurred.
        </P>
        <P>
          Please make sure the zone, street and building numbers on your order are
          correct. Qatari addresses are delivered on those numbers, and a wrong one is
          the most common cause of a failed delivery.
        </P>
      </Section>

      <Section heading="Questions">
        <P>
          Email{" "}
          <a
            href={`mailto:${settings.supportEmail}`}
            className="text-gold underline-offset-4 hover:underline"
          >
            {settings.supportEmail}
          </a>{" "}
          with your order reference and we will come back to you.
        </P>
      </Section>
    </ContentPage>
  );
}
