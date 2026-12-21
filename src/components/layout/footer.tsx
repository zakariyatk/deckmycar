"use client";

import Link from "next/link";
import { useLocale, useSettings } from "../providers";
import { Logo } from "./logo";
import { NewsletterForm } from "./newsletter-form";
import { InstagramIcon, PinIcon, TikTokIcon, WhatsAppIcon } from "../ui/icons";
import { CATEGORIES } from "@/data/categories";
import { whatsappLink } from "@/lib/whatsapp";

export function Footer() {
  const { locale, dict } = useLocale();
  const settings = useSettings();
  const year = new Date().getFullYear();

  const shopLinks = [
    { href: "/shop", label: dict.nav.shopAll },
    { href: "/new-arrivals", label: dict.nav.newArrivals },
    { href: "/best-sellers", label: dict.nav.bestSellers },
    ...CATEGORIES.slice(0, 4).map((c) => ({
      href: `/category/${c.slug}`,
      label: locale === "ar" ? c.nameAr : c.name,
    })),
  ];

  const helpLinks = [
    { href: "/contact", label: dict.footer.contact },
    { href: "/faqs", label: dict.footer.faqs },
    { href: "/shipping-policy", label: dict.footer.shipping },
    { href: "/returns-policy", label: dict.footer.returns },
    { href: "/account/orders", label: dict.order.myOrders },
  ];

  const legalLinks = [
    { href: "/about", label: dict.footer.about },
    { href: "/privacy-policy", label: dict.footer.privacy },
    { href: "/terms", label: dict.footer.terms },
  ];

  const wa = whatsappLink(settings.whatsappNumber, "");

  return (
    <footer className="mt-24 border-t border-line bg-ink-2">
      {/* Newsletter */}
      <div className="border-b border-line">
        <div className="shell grid gap-8 py-14 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            <p className="eyebrow mb-3">{dict.footer.follow}</p>
            <h2 className="text-[clamp(1.5rem,3vw,2rem)]">{dict.sections.newsletter}</h2>
            <p className="mt-3 max-w-md text-[14px] leading-relaxed text-muted">
              {dict.sections.newsletterSub}
            </p>
          </div>
          <div className="lg:justify-self-end lg:w-full lg:max-w-md">
            <NewsletterForm />
            <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
              {locale === "ar"
                ? "يمكنك إلغاء الاشتراك في أي وقت. لا نشارك بريدك مع أي جهة أخرى."
                : "Unsubscribe any time. We don't share your email with anyone else."}
            </p>
          </div>
        </div>
      </div>

      {/* Columns */}
      <div className="shell grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo tagline={dict.tagline} showTagline />
          <p className="mt-5 max-w-xs text-[13.5px] leading-relaxed text-muted">
            {dict.footer.aboutBody}
          </p>

          <p className="mt-6 flex items-center gap-2 text-[13px] text-muted">
            <PinIcon width={16} height={16} className="text-gold" />
            {dict.footer.market}
          </p>

          <div className="mt-5 flex items-center gap-2.5">
            {wa ? (
              <SocialLink href={wa} label="WhatsApp">
                <WhatsAppIcon width={18} height={18} />
              </SocialLink>
            ) : null}
            {settings.instagramHandle ? (
              <SocialLink
                href={`https://instagram.com/${settings.instagramHandle}`}
                label="Instagram"
              >
                <InstagramIcon width={18} height={18} />
              </SocialLink>
            ) : null}
            {settings.tiktokHandle ? (
              <SocialLink
                href={`https://tiktok.com/@${settings.tiktokHandle}`}
                label="TikTok"
              >
                <TikTokIcon width={18} height={18} />
              </SocialLink>
            ) : null}
          </div>
        </div>

        <FooterColumn title={dict.footer.shop} links={shopLinks} />
        <FooterColumn title={dict.footer.help} links={helpLinks} />
        <FooterColumn title={dict.footer.legal} links={legalLinks} />
      </div>

      {/* Base */}
      <div className="border-t border-line">
        <div className="shell flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] text-faint">
            © {year} {settings.businessName}. {dict.footer.rights}
          </p>
          <p className="font-display text-[10px] uppercase tracking-[0.2em] text-faint">
            {dict.tagline}
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: Array<{ href: string; label: string }>;
}) {
  return (
    <nav aria-label={title}>
      <p className="mb-4 font-display text-[10.5px] uppercase tracking-[0.2em] text-fg">
        {title}
      </p>
      <ul className="space-y-2.5">
        {links.map((l) => (
          <li key={l.href + l.label}>
            <Link
              href={l.href}
              className="text-[13.5px] text-muted transition-colors hover:text-gold"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SocialLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-line-2 text-muted transition-colors hover:border-gold hover:text-gold"
    >
      {children}
    </a>
  );
}
