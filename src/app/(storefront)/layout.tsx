import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { WhatsAppButton } from "@/components/layout/whatsapp-button";
import { DemoBanner } from "@/components/layout/demo-banner";

/**
 * Storefront chrome. Lives in a route group so the admin, which shares the
 * root layout's fonts and providers, does not inherit the shop header,
 * footer or floating WhatsApp button.
 */
export default function StorefrontLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <AnnouncementBar />
      <Header />
      <DemoBanner />
      <main id="main">{children}</main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
