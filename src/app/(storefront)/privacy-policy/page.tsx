import type { Metadata } from "next";
import { readSettings, isSupabaseConfigured } from "@/lib/db";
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
  title: "Privacy Policy",
  description:
    "What personal data DeckMyCar collects from customers in Qatar, why, how long it is kept, and how to ask for it to be deleted.",
  alternates: { canonical: "/privacy-policy" },
};

const UPDATED = "2026-12-20";

export default async function PrivacyPolicyPage() {
  const settings = await readSettings();
  const hosted = isSupabaseConfigured();

  return (
    <ContentPage
      title="Privacy Policy"
      intro="What we collect, why we collect it, and what we do not do with it."
      updated={UPDATED}
      aside={
        <>
          <SideCard title="What we never do">
            <UL>
              <LI>Sell or rent your data to anyone.</LI>
              <LI>Store your card details — we never see them.</LI>
              <LI>Ask for your bank password or a one-time passcode.</LI>
              <LI>Send marketing you did not ask for.</LI>
            </UL>
          </SideCard>
          <SideCard title="Contact">
            <p>
              For anything in this policy, email{" "}
              <a
                href={`mailto:${settings.supportEmail}`}
                className="text-gold underline-offset-4 hover:underline"
              >
                {settings.supportEmail}
              </a>
              .
            </p>
          </SideCard>
        </>
      }
    >
      <Section heading="Who we are">
        <P>
          {settings.businessName}
          {settings.legalName ? `, operating as ${settings.legalName},` : ""} sells car
          accessories online to customers in Qatar. This policy covers the deckmycar.com
          website and the orders placed through it.
        </P>
      </Section>

      <Section heading="What we collect">
        <P>We collect only what an order actually needs:</P>
        <UL>
          <LI>
            <span className="text-fg">To deliver an order</span> — your name, mobile
            number, email address, and your area, zone, street, building and any unit
            number or delivery note.
          </LI>
          <LI>
            <span className="text-fg">To run the order</span> — what you bought, what you
            paid, the delivery fee, any discount code used, and the status history of the
            order.
          </LI>
          <LI>
            <span className="text-fg">If you subscribe</span> — your email address and
            the language you were browsing in.
          </LI>
        </UL>
        <P>
          We do not ask for your date of birth, your Qatar ID, your employer or anything
          else that an order does not require.
        </P>
      </Section>

      <Section heading="What stays in your browser">
        <P>
          Your cart, your wishlist, your recently viewed products, your language choice
          and the list of orders you have placed on that device are stored in your own
          browser, not on our servers. Clearing your browser data clears them.
        </P>
        <P>
          We do not use advertising or tracking cookies, and there is no third-party
          analytics script on this site. That is why you are not being asked to accept
          cookies.
        </P>
      </Section>

      <Section heading="Payment information">
        <P>
          Cash on delivery means you pay the courier directly. No payment details reach
          us at all.
        </P>
        {settings.cardEnabled ? (
          <P>
            Card payments are handled entirely by our payment provider on their own
            systems. We receive confirmation that a payment succeeded and the last four
            digits of the card. We never see or store the full card number, expiry or
            security code.
          </P>
        ) : (
          <P>
            Card and Apple Pay are not currently available on this site, so no card data
            is collected anywhere.
          </P>
        )}
      </Section>

      <Section heading="Who else sees your data">
        <UL>
          <LI>
            <span className="text-fg">The courier</span> delivering your order receives
            your name, phone number and address. They need all three to deliver it.
          </LI>
          <LI>
            <span className="text-fg">The supplier</span> shipping your item receives the
            product reference and the delivery address. They are not given your email
            address or your order history.
          </LI>
          <LI>
            <span className="text-fg">Nobody else.</span> We do not sell, rent or trade
            personal data, and we do not share it for advertising.
          </LI>
        </UL>
      </Section>

      <Section heading="Where it is stored and for how long">
        <P>
          {hosted
            ? "Order and customer records are held in our hosted database, protected by per-row access rules so one customer's record cannot be read through another's session."
            : "Order and customer records are currently held in this store's own database."}{" "}
          Access is limited to people who need it to fulfil orders.
        </P>
        <P>
          We keep order records for as long as we may need them for accounting,
          warranty and dispute purposes, and no longer. Newsletter subscriptions are kept
          until you unsubscribe.
        </P>
      </Section>

      <Section heading="Your choices">
        <UL>
          <LI>
            Ask us what we hold about you, and we will send you a copy.
          </LI>
          <LI>Ask us to correct anything that is wrong.</LI>
          <LI>
            Ask us to delete your data. We will, except where we are required to keep a
            record of a completed sale.
          </LI>
          <LI>
            Unsubscribe from the newsletter at any time, with no effect on orders you
            have placed.
          </LI>
        </UL>
        <P>
          Email{" "}
          <a
            href={`mailto:${settings.supportEmail}`}
            className="text-gold underline-offset-4 hover:underline"
          >
            {settings.supportEmail}
          </a>{" "}
          and we will respond within 14 days.
        </P>
      </Section>

      <Callout title="Children">
        This site is not intended for children, and we do not knowingly collect data from
        anyone under 18. If you believe a child has given us their details, tell us and
        we will delete them.
      </Callout>

      <Section heading="Changes to this policy">
        <P>
          If we change how we handle personal data we will update this page and change
          the date at the top. Material changes will be announced on the site.
        </P>
      </Section>
    </ContentPage>
  );
}
