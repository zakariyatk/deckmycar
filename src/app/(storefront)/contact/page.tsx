import type { Metadata } from "next";
import Link from "next/link";
import { readSettings } from "@/lib/db";
import { whatsappLink } from "@/lib/whatsapp";
import { prettyPhone } from "@/lib/format";
import { buttonClass } from "@/components/ui/primitives";
import { MailIcon, WhatsAppIcon, InstagramIcon, TikTokIcon } from "@/components/ui/icons";
import { ContentPage, P, Section, SideCard } from "@/components/content/prose";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact DeckMyCar",
  description:
    "Get in touch with DeckMyCar about a product, a fitment question, delivery in Qatar, or an existing order.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const settings = await readSettings();
  const wa = settings.whatsappNumber
    ? whatsappLink(settings.whatsappNumber, "Hi DeckMyCar, I have a question.")
    : null;

  return (
    <ContentPage
      title="Contact Us"
      intro="Ask us anything about a product, whether it fits your car, delivery, or an order you have already placed."
      aside={
        <>
          <SideCard title="Before you write">
            <p>
              If your question is about an order, include the reference beginning{" "}
              <span className="text-fg">DMC-</span>. You will find it on your order
              page and in the confirmation you saw at checkout.
            </p>
            <p className="pt-2">
              <Link
                href="/account/orders"
                className="text-gold underline-offset-4 hover:underline"
              >
                Find my orders →
              </Link>
            </p>
          </SideCard>
          <SideCard title="Common questions">
            <p>
              Delivery times and fees, returns, and fitment are answered in full on the{" "}
              <Link href="/faqs" className="text-gold underline-offset-4 hover:underline">
                FAQs
              </Link>{" "}
              page.
            </p>
          </SideCard>
        </>
      }
    >
      <Section heading="Email">
        <P>
          The surest way to reach us, and the right one for anything involving an order,
          a return or a refund.
        </P>
        <p>
          <a
            href={`mailto:${settings.supportEmail}`}
            className={buttonClass("primary", "md")}
          >
            <MailIcon width={17} height={17} />
            {settings.supportEmail}
          </a>
        </p>
        <P>
          We answer during working hours, Sunday to Thursday, and aim to reply within one
          working day.
        </P>
      </Section>

      {wa ? (
        <Section heading="WhatsApp">
          <P>
            Quickest for a short question — whether something fits, what the delivery
            window is, or where your order has got to.
          </P>
          <p>
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass("secondary", "md")}
            >
              <WhatsAppIcon width={17} height={17} />
              {prettyPhone(settings.whatsappNumber.replace(/^974/, ""))}
            </a>
          </p>
        </Section>
      ) : (
        <Section heading="WhatsApp">
          <P>
            Our WhatsApp line is not open yet. Rather than publish a number that nobody
            answers, we have left it off until it is staffed. Email reaches us today.
          </P>
        </Section>
      )}

      {settings.instagramHandle || settings.tiktokHandle ? (
        <Section heading="Social">
          <P>
            New arrivals and fitting photos go up here first. Please use email for
            anything about an order — direct messages are not monitored for support.
          </P>
          <p className="flex flex-wrap gap-2.5">
            {settings.instagramHandle ? (
              <a
                href={`https://instagram.com/${settings.instagramHandle}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass("secondary", "sm")}
              >
                <InstagramIcon width={16} height={16} />@{settings.instagramHandle}
              </a>
            ) : null}
            {settings.tiktokHandle ? (
              <a
                href={`https://tiktok.com/@${settings.tiktokHandle}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass("secondary", "sm")}
              >
                <TikTokIcon width={16} height={16} />@{settings.tiktokHandle}
              </a>
            ) : null}
          </p>
        </Section>
      ) : null}

      <Section heading="Where we operate">
        <P>
          {settings.businessName} is an online retailer serving the State of Qatar. We
          deliver across the country and do not operate a shop counter, so there is no
          address to visit — but there is always someone on email.
        </P>
      </Section>
    </ContentPage>
  );
}
