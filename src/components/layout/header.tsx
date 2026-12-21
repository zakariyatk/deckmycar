"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLocale, useStore } from "../providers";
import { Logo } from "./logo";
import { SearchOverlay } from "./search-overlay";
import {
  CartIcon,
  CloseIcon,
  HeartIcon,
  MenuIcon,
  SearchIcon,
  UserIcon,
} from "../ui/icons";
import { cx } from "../ui/primitives";
import { CATEGORIES } from "@/data/categories";

export function Header() {
  const { locale, dict, setLocale } = useLocale();
  const { cartCount, wishlist, ready } = useStore();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const links = [
    { href: "/", label: dict.nav.home },
    { href: "/shop", label: dict.nav.shopAll },
    { href: "/category/car-electronics", label: dict.nav.electronics },
    { href: "/category/interior-accessories", label: dict.nav.interior },
    { href: "/category/exterior-accessories", label: dict.nav.exterior },
    { href: "/category/offroad-4x4", label: dict.nav.offroad },
    { href: "/new-arrivals", label: dict.nav.newArrivals },
    { href: "/best-sellers", label: dict.nav.bestSellers },
  ];

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile drawer whenever the route changes. Tracking the path
  // the drawer was opened on lets this be derived rather than set from an
  // effect, which would render the drawer open for one frame on the new page.
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    if (menuOpen) setMenuOpen(false);
  }

  useEffect(() => {
    const previous = document.body.style.overflow;
    if (menuOpen) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <>
      <header
        className={cx(
          "sticky top-0 z-40 transition-all duration-300",
          scrolled
            ? "border-b border-line bg-ink/92 backdrop-blur-xl"
            : "border-b border-transparent bg-ink/70 backdrop-blur-md",
        )}
      >
        <div className="shell flex h-16 items-center justify-between gap-4 lg:h-[72px]">
          {/* Left: menu (mobile) + logo */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={dict.nav.menu}
              aria-expanded={menuOpen}
              className="-ms-2 flex h-10 w-10 items-center justify-center rounded-full text-fg transition-colors hover:bg-card-2 xl:hidden"
            >
              <MenuIcon />
            </button>
            <Logo tagline={dict.tagline} />
          </div>

          {/* Centre: primary nav */}
          <nav
            aria-label="Primary"
            className="hidden items-center gap-0.5 xl:flex"
          >
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cx(
                  "relative rounded-full px-3 py-2 font-display text-[11.5px] uppercase tracking-[0.1em] transition-colors",
                  isActive(l.href) ? "text-gold" : "text-muted hover:text-fg",
                )}
              >
                {l.label}
                {isActive(l.href) ? (
                  <span className="absolute inset-x-3 -bottom-0.5 h-px bg-gold" />
                ) : null}
              </Link>
            ))}
          </nav>

          {/* Right: actions */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setLocale(locale === "en" ? "ar" : "en")}
              className="me-1 hidden h-9 items-center rounded-full border border-line-2 px-3 font-display text-[11px] tracking-[0.08em] text-muted transition-colors hover:border-gold hover:text-gold sm:flex"
              aria-label={`Switch language to ${dict.common.language}`}
            >
              {dict.common.language}
            </button>

            <IconAction
              label={dict.nav.search}
              onClick={() => setSearchOpen(true)}
            >
              <SearchIcon />
            </IconAction>

            <IconAction label={dict.nav.account} href="/account/orders">
              <UserIcon />
            </IconAction>

            <IconAction
              label={dict.nav.wishlist}
              href="/wishlist"
              badge={ready && wishlist.length > 0 ? wishlist.length : undefined}
            >
              <HeartIcon />
            </IconAction>

            <IconAction
              label={dict.nav.cart}
              href="/cart"
              badge={ready && cartCount > 0 ? cartCount : undefined}
            >
              <CartIcon />
            </IconAction>
          </div>
        </div>
      </header>

      {/* --- Mobile drawer --- */}
      {menuOpen ? (
        <div className="fixed inset-0 z-[120] xl:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 animate-fade-in bg-ink/80 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
            aria-label={dict.nav.close}
            tabIndex={-1}
          />
          <div className="animate-fade-in absolute inset-y-0 start-0 flex w-[86%] max-w-sm flex-col border-e border-line-2 bg-ink-2">
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <Logo />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={dict.nav.close}
                className="flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:text-fg"
              >
                <CloseIcon />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Mobile">
              {links.slice(0, 2).map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={cx(
                    "block rounded-xl px-4 py-3 font-display text-sm uppercase tracking-[0.1em] transition-colors",
                    isActive(l.href) ? "bg-card text-gold" : "text-fg hover:bg-card",
                  )}
                >
                  {l.label}
                </Link>
              ))}

              <p className="px-4 pb-1.5 pt-5 font-display text-[10px] uppercase tracking-[0.2em] text-faint">
                {dict.sections.shopByCategory}
              </p>
              {CATEGORIES.map((c) => (
                <Link
                  key={c.slug}
                  href={`/category/${c.slug}`}
                  className="block rounded-xl px-4 py-2.5 text-[14px] text-muted transition-colors hover:bg-card hover:text-fg"
                >
                  {locale === "ar" ? c.nameAr : c.name}
                </Link>
              ))}

              <p className="px-4 pb-1.5 pt-5 font-display text-[10px] uppercase tracking-[0.2em] text-faint">
                {dict.sections.explore}
              </p>
              {links.slice(6).map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="block rounded-xl px-4 py-2.5 text-[14px] text-muted transition-colors hover:bg-card hover:text-fg"
                >
                  {l.label}
                </Link>
              ))}
            </nav>

            <div className="border-t border-line p-4">
              <button
                type="button"
                onClick={() => setLocale(locale === "en" ? "ar" : "en")}
                className="flex h-11 w-full items-center justify-center rounded-full border border-line-2 font-display text-[12px] tracking-[0.1em] text-muted transition-colors hover:border-gold hover:text-gold"
              >
                {dict.common.language}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {searchOpen ? <SearchOverlay onClose={() => setSearchOpen(false)} /> : null}
    </>
  );
}

function IconAction({
  label,
  href,
  onClick,
  badge,
  children,
}: {
  label: string;
  href?: string;
  onClick?: () => void;
  badge?: number;
  children: React.ReactNode;
}) {
  const inner = (
    <>
      {children}
      {badge !== undefined ? (
        <span className="absolute -end-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gold px-1 font-display text-[10px] font-bold tabular-nums text-ink">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </>
  );

  const className =
    "relative flex h-10 w-10 items-center justify-center rounded-full text-fg transition-colors hover:bg-card-2 hover:text-gold";

  if (href) {
    return (
      <Link href={href} aria-label={label} className={className}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-label={label} className={className}>
      {inner}
    </button>
  );
}
