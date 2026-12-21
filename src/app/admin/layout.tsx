import type { Metadata } from "next";

export const metadata: Metadata = {
  // `absolute` so the root layout's "%s | DeckMyCar" template is not applied
  // on top of this.
  title: { absolute: "Admin | DeckMyCar" },
  // The admin must never be indexed, and must not leak a description either.
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Bare admin shell. The sidebar lives in the (panel) route group so the
 * login screen — the one admin page an unauthenticated visitor can reach —
 * does not render navigation to pages they cannot open.
 */
export default function AdminRootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
