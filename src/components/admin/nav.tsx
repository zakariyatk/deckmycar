"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cx } from "@/components/ui/primitives";
import {
  BoxIcon,
  ChartIcon,
  CloseIcon,
  MenuIcon,
  SettingsIcon,
  TagIcon,
  TruckIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { appPath } from "@/lib/base-path";

const LINKS = [
  { href: "/admin", label: "Dashboard", icon: ChartIcon, exact: true },
  { href: "/admin/orders", label: "Orders", icon: TruckIcon },
  { href: "/admin/products", label: "Products", icon: BoxIcon },
  { href: "/admin/customers", label: "Customers", icon: UsersIcon },
  { href: "/admin/marketing", label: "Marketing", icon: TagIcon },
  { href: "/admin/settings", label: "Settings", icon: SettingsIcon },
];

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5">
      {LINKS.map(({ href, label, icon: Icon, exact }) => {
        const active = isActive(pathname, href, exact);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cx(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] transition",
              active
                ? "bg-gold/12 text-gold"
                : "text-muted hover:bg-card-2 hover:text-fg",
            )}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminSidebar() {
  return (
    <div className="hidden w-60 shrink-0 border-e border-line bg-ink-2 lg:block">
      <div className="sticky top-0 flex h-screen flex-col px-4 py-6">
        <Link href="/admin" className="mb-7 block px-3">
          <span className="font-display text-[15px] tracking-[0.1em] text-fg">
            DECK<span className="text-gold">MY</span>CAR
          </span>
          <span className="mt-0.5 block font-display text-[10px] uppercase tracking-[0.2em] text-faint">
            Admin
          </span>
        </Link>
        <NavList />
        <div className="mt-auto space-y-1 px-3 pt-6">
          <Link
            href="/"
            className="block text-[12px] text-faint underline-offset-4 hover:text-gold hover:underline"
          >
            View storefront →
          </Link>
          <form action={appPath("/api/admin/logout")} method="post">
            <button
              type="submit"
              className="text-[12px] text-faint underline-offset-4 hover:text-bad hover:underline"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function AdminMobileBar() {
  const [open, setOpen] = useState(false);
  return (
    <div className="sticky top-0 z-40 border-b border-line bg-ink-2/95 backdrop-blur lg:hidden">
      <div className="flex items-center justify-between px-4 py-3">
        <Link href="/admin" className="font-display text-[14px] tracking-[0.1em] text-fg">
          DECK<span className="text-gold">MY</span>CAR
          <span className="ms-2 text-[10px] uppercase tracking-[0.2em] text-faint">
            Admin
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Close admin menu" : "Open admin menu"}
          className="rounded-lg border border-line-2 p-2 text-muted"
        >
          {open ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </button>
      </div>
      {open ? (
        <div className="border-t border-line px-4 py-3">
          <NavList onNavigate={() => setOpen(false)} />
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
            <Link href="/" className="text-[12px] text-faint hover:text-gold">
              View storefront →
            </Link>
            <form action={appPath("/api/admin/logout")} method="post">
              <button type="submit" className="text-[12px] text-faint hover:text-bad">
                Sign out
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
