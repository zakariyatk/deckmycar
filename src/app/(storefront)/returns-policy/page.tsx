import type { Metadata } from "next";
import { readSettings } from "@/lib/db";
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
  title: "Return & Refund Policy",
  description:
    "How to return a car accessory bought from DeckMyCar in Qatar: the 7-day window, what can and cannot be returned, and how refunds are paid.",
  alternates: { canonical: "/returns-policy" },
};

const UPDATED = "2026-12-20";

export default async function ReturnsPolicyPage() {
  const settings = await readSettings();

  return (
    <ContentPage
      title="Return & Refund Policy"
      intro="What you can send back, by when, and how you get your money."
      updated={UPDATED}
      aside={
        <>
          <SideCard title="In short">
            <UL>
              <LI>7 days from delivery to tell us you want to return something.</LI>
              <LI>Unused, in its original packaging, with everything it came with.</LI>
              <LI>Faulty or wrong item: we pay the return cost.</LI>
              <LI>Changed your mind: you pay the return cost.</LI>
            </UL>
          </SideCard>
          <SideCard title="Start a return">
            <p>
              Email{" "}
              <a
                href={`mailto:${settings.supportEmail}`}
                className="text-gold underline-offset-4 hover:underline"
              >
                {settings.supportEmail}
              </a>{" "}
              with your DMC- reference, what you want to return and why. Photographs
              help if the item is damaged or faulty.
            </p>
          </SideCard>
        </>
      }
    >
      <Section heading="The return window">
        <P>
          You have 7 days from the day your order is delivered to tell us you want to
          return an item. Once you have told us, you have a further 7 days to get it back
          to us.
        </P>
        <P>
          We cannot accept a return request made after that window has closed, except
          where the item is faulty and the fault is covered below.
        </P>
      </Section>

      <Section heading="Condition of returned items">
        <P>To be accepted, a returned item must be:</P>
        <UL>
          <LI>unused and unfitted, in resaleable condition;</LI>
          <LI>in its original packaging, with any seals and protective film intact;</LI>
          <LI>complete, with all cables, fixings, adapters and manuals it came with.</LI>
        </UL>
        <P>
          An item that has been fitted to a vehicle, cut to length, wired in, or whose
          adhesive backing has been used cannot be resold and cannot be returned unless
          it is faulty.
        </P>
      </Section>

      <Section heading="What cannot be returned">
        <UL>
          <LI>
            Items made or configured to your specification, including anything cut,
            trimmed or custom-fitted.
          </LI>
          <LI>
            Hygiene-sensitive items where the seal has been broken, such as seat covers
            and cabin filters.
          </LI>
          <LI>
            Consumables that have been opened or part-used, such as polishes, sealants,
            shampoos and coatings.
          </LI>
          <LI>Items damaged by incorrect fitting, misuse, or an accident after delivery.</LI>
        </UL>
      </Section>

      <Section heading="Faulty, damaged or wrong items">
        <P>
          If an item arrives damaged, is not what you ordered, or fails within the
          manufacturer&apos;s warranty period, tell us as soon as you notice. For damage
          in transit, tell us within 48 hours of delivery and send photographs of the
          item and its packaging.
        </P>
        <P>
          For anything that is our mistake or a genuine fault we arrange and pay for
          collection, and you choose a replacement or a full refund including the
          original delivery fee.
        </P>
      </Section>

      <Section heading="Who pays the return cost">
        <UL>
          <LI>
            <span className="text-fg">Faulty, damaged or wrong item</span> — we pay. The
            original delivery fee is refunded too.
          </LI>
          <LI>
            <span className="text-fg">Changed your mind</span> — you pay the cost of
            getting the item back to us, and the original delivery fee is not refunded.
          </LI>
        </UL>
      </Section>

      <Section heading="How refunds are paid">
        <P>
          We inspect returned items on arrival and email you the outcome within 3 working
          days. Approved refunds are paid within 7 working days of that inspection.
        </P>
        <P>
          Cash-on-delivery orders are refunded by bank transfer to an account in the
          name of the person who placed the order. We will ask you for those details when
          the refund is approved — we never ask for them before, and we never ask for
          card numbers or one-time passcodes.
        </P>
        {settings.cardEnabled ? (
          <P>
            Card orders are refunded to the card used for the original payment. Your bank
            may take a further few working days to show it.
          </P>
        ) : null}
      </Section>

      <Callout tone="warn" title="Cancelling before dispatch">
        If your order has not yet been dispatched you can cancel it for a full refund,
        including delivery. Email us with your reference as soon as you can — once an
        order has left the warehouse it has to be handled as a return.
      </Callout>

      <Section heading="Your statutory rights">
        <P>
          This policy sits alongside your rights under Qatari consumer protection law
          (Law No. 8 of 2008) and does not replace them. Where this policy gives you less
          than the law does, the law applies.
        </P>
      </Section>
    </ContentPage>
  );
}
