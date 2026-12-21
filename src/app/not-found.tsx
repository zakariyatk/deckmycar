import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { WhatsAppButton } from "@/components/layout/whatsapp-button";
import { NotFoundContent } from "@/components/layout/not-found-content";

/**
 * Next.js renders this for a URL that matches no route at all, outside any
 * route group — so it has to bring the storefront chrome with it. A bare 404
 * with no header would leave a visitor with nowhere to go.
 */
export default function RootNotFound() {
  return (
    <>
      <AnnouncementBar />
      <Header />
      <main id="main">
        <NotFoundContent />
      </main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
