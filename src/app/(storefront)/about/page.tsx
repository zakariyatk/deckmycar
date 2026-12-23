import type { Metadata } from "next";
import Link from "next/link";
import { readSettings } from "@/lib/db";
import { CATEGORIES } from "@/data/categories";
import { allProducts } from "@/lib/catalog";
import { buttonClass } from "@/components/ui/primitives";
import {
  ContentPage,
  LI,
  P,
  Section,
  SideCard,
  UL,
} from "@/components/content/prose";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About DeckMyCar — Car accessories in Qatar",
  description:
    "Why DeckMyCar exists, how we choose what we sell, and how orders reach you in Qatar. Deck out your car.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const settings = await readSettings();
  const productCount = (await allProducts()).length;

  return (
    <ContentPage
      title="More Than Accessories. It's Your Driving Lifestyle."
      intro="DeckMyCar exists for people who treat the car as something to get right, not just something to get around in."
      aside={
        <>
          <SideCard title="At a glance">
            <UL>
              <LI>Based in and serving Qatar only.</LI>
              <LI>
                {CATEGORIES.length} categories, {productCount} products listed.
              </LI>
              <LI>Cash on delivery across the country.</LI>
              <LI>Prices in QAR, English and Arabic.</LI>
            </UL>
          </SideCard>
          <SideCard title="Talk to us">
            <p>
              Questions about fitment, delivery or an order:{" "}
              <a
                href={`mailto:${settings.supportEmail}`}
                className="text-gold underline-offset-4 hover:underline"
              >
                {settings.supportEmail}
              </a>
              .
            </p>
            <p className="pt-2">
              <Link href="/contact" className={buttonClass("secondary", "sm", "w-full")}>
                Contact
              </Link>
            </p>
          </SideCard>
        </>
      }
    >
      <Section heading="Why we started">
        <P>
          Buying a decent car accessory in Qatar usually means one of two things: paying
          a premium at a dealer for something generic, or ordering from overseas and
          waiting weeks without knowing whether it will fit, arrive, or work in 48°C.
        </P>
        <P>
          {settings.businessName} was built to sit between those. We select products,
          price them in riyals, deliver them here, and tell you plainly what we know
          about each one.
        </P>
      </Section>

      <Section heading="How we choose what to sell">
        <P>
          Everything in the catalogue has to clear the same three questions before it is
          listed:
        </P>
        <UL>
          <LI>
            <span className="text-fg">Does it survive a Gulf summer?</span> A cabin here
            reaches temperatures that destroy lithium cells and soften cheap adhesives.
            Heat tolerance is a product requirement, not a bonus.
          </LI>
          <LI>
            <span className="text-fg">Is the specification real?</span> We publish what
            the manufacturer states, and we attribute it to them. We do not round figures
            up or invent compatibility.
          </LI>
          <LI>
            <span className="text-fg">Would it be worth the delivery wait?</span> If an
            item is no better than something you could buy locally today, there is no
            reason for us to list it.
          </LI>
        </UL>
      </Section>

      <Section heading="How your order actually reaches you">
        <P>
          We work with partner warehouses rather than holding our own stock. When you
          order, the item is prepared by the supplier and then delivered to your address
          in Qatar by courier. That is why each product page shows a dispatch window as
          well as a delivery estimate.
        </P>
        <P>
          We tell you this because it affects how long you wait, and because you should
          hear it from us rather than work it out from a tracking number. The{" "}
          <Link
            href="/shipping-policy"
            className="text-gold underline-offset-4 hover:underline"
          >
            shipping policy
          </Link>{" "}
          sets out every zone, fee and timeframe.
        </P>
      </Section>

      <Section heading="What we will not do">
        <UL>
          <LI>
            Claim an item fits your car unless the supplier&apos;s specification says so.
            Where fitment is unknown, the product page says that and invites you to ask.
          </LI>
          <LI>
            Show star ratings or reviews we do not have. Until real customers have
            written them, products say &ldquo;no reviews yet&rdquo;.
          </LI>
          <LI>
            Advertise free delivery, a discount or a sale that the business is not
            actually running.
          </LI>
          <LI>
            Take card details through a payment route we cannot complete.
          </LI>
        </UL>
      </Section>

      <Section heading="Where we are going">
        <P>
          The range grows category by category rather than all at once, so that each
          product is one we can answer questions about. If something you want is not
          here, tell us — what people ask for is the clearest signal we get.
        </P>
      </Section>
    </ContentPage>
  );
}
