import { AdminMobileBar, AdminSidebar } from "@/components/admin/nav";

/**
 * Admin chrome. It sits outside the (storefront) route group, so it shares
 * the root layout's fonts and providers but none of the shop header, footer
 * or floating WhatsApp button.
 */
export default function AdminPanelLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen bg-ink">
      <AdminSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminMobileBar />
        <main id="main" className="min-w-0 flex-1 px-4 py-7 sm:px-7 lg:px-9">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
