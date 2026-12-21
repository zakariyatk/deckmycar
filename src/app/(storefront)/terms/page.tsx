import type { Metadata } from "next";
import Link from "next/link";
import { readSettings } from "@/lib/db";
import { money } from "@/lib/format";
import {
  Callout,
  ContentPage,
  LI,
  P,
  Section,
  UL,
} from "@/components/content/prose";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "The terms you agree to when you order from DeckMyCar in Qatar: pricing, acceptance of orders, fitment, warranty and governing law.",
  alternates: { canonical: "/terms" },
};

const UPDATED = "2026-12-20";

export default async function TermsPage() {
  const settings = await readSettings();

  return (
    <ContentPage
      title="Terms & Conditions"
      intro="The agreement between you and us when you order from this site."
      updated={UPDATED}
    >
      <Section heading="1. Who these terms are with">
        <P>
          These terms are between you and {settings.businessName}
          {settings.legalName ? ` (${settings.legalName})` : ""}, trading online in the
          State of Qatar. Placing an order means you accept them.
        </P>
      </Section>

      <Section heading="2. Prices and currency">
        <P>
          All prices are in Qatari Riyal (QAR) and include any applicable taxes.
          {settings.taxEnabled
            ? ` ${settings.taxLabel} at ${settings.taxRate}% is shown separately at checkout.`
            : " No separate sales tax is charged on retail goods in Qatar at present, so no tax line appears at checkout."}
        </P>
        <P>
          Delivery is charged separately according to the{" "}
          <Link href="/shipping-policy" className="text-gold underline-offset-4 hover:underline">
            shipping policy
          </Link>
          . The total you are shown at checkout is the total you pay — there are no fees
          added afterwards.
        </P>
        <P>
          Every price is recalculated on our server when you place the order. If a price
          on this site is obviously wrong — a decimal point in the wrong place, for
          instance — we are not obliged to sell at it, and we will contact you before
          doing anything with your order.
        </P>
      </Section>

      <Section heading="3. When a contract is formed">
        <P>
          Submitting an order is an offer to buy. The confirmation screen and reference
          you receive acknowledge that we have your order, not that we have accepted it.
          The contract is formed when we confirm the order has been dispatched.
        </P>
        <P>We may decline an order if:</P>
        <UL>
          <LI>the item turns out to be unavailable from our supplier;</LI>
          <LI>the delivery address is outside the zones we serve;</LI>
          <LI>we cannot reach you on the contact details given;</LI>
          <LI>we have reason to believe the order is fraudulent.</LI>
        </UL>
        <P>If we decline, nothing is charged and we will tell you why.</P>
      </Section>

      <Section heading="4. Payment">
        <P>
          {settings.codEnabled
            ? `Cash on delivery is accepted across Qatar${settings.codFee > 0 ? `, with a handling fee of ${money(settings.codFee)} shown at checkout` : " at no extra charge"}. Payment is made to the courier when the order arrives.`
            : "Cash on delivery is not currently accepted."}
        </P>
        <P>
          {settings.cardEnabled
            ? "Card payments are processed by our payment provider. We never see or store your full card details."
            : "Card and Apple Pay are not available on this site yet. Rather than collect card details we cannot process, those options are switched off at checkout."}
        </P>
      </Section>

      <Section heading="5. Products, images and descriptions">
        <P>
          Specifications, measurements and performance figures are as stated by the
          manufacturer or supplier. We reproduce them; we do not test them ourselves and
          we do not add claims of our own.
        </P>
        <P>
          Product images illustrate the item and may differ in colour rendition or in
          the accessories shown. Where a product page shows generated artwork rather than
          a photograph, it says so.
        </P>
      </Section>

      <Callout tone="warn" title="6. Fitment is your responsibility to confirm">
        Where a product page states which vehicles an item fits, that information comes
        from the supplier&apos;s specification. Where it says fitment is not specified,
        we genuinely do not know — we will not guess on your behalf. Please check
        against your own vehicle, or ask us before ordering. An item returned because it
        did not fit a vehicle we made no claim about is treated as a change of mind.
      </Callout>

      <Section heading="7. Fitting and installation">
        <P>
          We sell parts and accessories; we do not fit them. Anything that connects to
          your vehicle&apos;s electrical system, lighting, or safety equipment should be
          fitted by a competent person. We are not responsible for damage caused by
          incorrect fitting, nor for any effect fitting may have on your vehicle&apos;s
          own warranty.
        </P>
        <P>
          It is your responsibility to make sure that anything you fit is legal for road
          use in Qatar. Some lighting and tinting products are intended for off-road or
          show use only, and product pages say so where the supplier states it.
        </P>
      </Section>

      <Section heading="8. Warranty">
        <P>
          Items carry the manufacturer&apos;s warranty where one is offered, stated on
          the product page. We will help you make a warranty claim. Warranty does not
          cover wear and tear, accident damage, misuse or incorrect fitting.
        </P>
      </Section>

      <Section heading="9. Returns">
        <P>
          Returns and refunds are governed by our{" "}
          <Link
            href="/returns-policy"
            className="text-gold underline-offset-4 hover:underline"
          >
            return and refund policy
          </Link>
          , which forms part of these terms.
        </P>
      </Section>

      <Section heading="10. Discount codes">
        <P>
          Discount codes are validated on our server when the order is placed. A code may
          have a minimum spend, an expiry date and a usage limit; these are applied as
          configured at the moment you order. Codes cannot be combined unless we say so,
          and cannot be applied retrospectively to an order already placed.
        </P>
      </Section>

      <Section heading="11. Your account and accuracy">
        <P>
          Checkout is guest-based: there is no password to lose. You are responsible for
          the accuracy of the delivery details you give us, and for keeping your order
          link private — anyone with that link can see the order.
        </P>
      </Section>

      <Section heading="12. Liability">
        <P>
          Our liability for any order is limited to the amount you paid for it. We are
          not liable for indirect or consequential loss, including loss of use of a
          vehicle. Nothing here limits liability that cannot be limited under Qatari law,
          including liability for death or personal injury caused by negligence.
        </P>
      </Section>

      <Section heading="13. Governing law">
        <P>
          These terms are governed by the laws of the State of Qatar, and the courts of
          Qatar have exclusive jurisdiction. Your rights under Qatari consumer protection
          law (Law No. 8 of 2008) are unaffected.
        </P>
      </Section>

      <Section heading="14. Changes">
        <P>
          We may update these terms. The version that applies to your order is the one
          published when you placed it, and the date at the top of this page tells you
          when it last changed.
        </P>
      </Section>

      <Section heading="15. Contact">
        <P>
          <a
            href={`mailto:${settings.supportEmail}`}
            className="text-gold underline-offset-4 hover:underline"
          >
            {settings.supportEmail}
          </a>
        </P>
      </Section>
    </ContentPage>
  );
}
