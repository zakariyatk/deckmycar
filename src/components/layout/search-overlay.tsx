"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "../providers";
import { CloseIcon, SearchIcon } from "../ui/icons";
import { cx } from "../ui/primitives";
import { money } from "@/lib/format";

interface Suggestion {
  slug: string;
  name: string;
  brand: string;
  price: number;
  category: string;
}

interface SearchResponse {
  products: Suggestion[];
  categories: Array<{ slug: string; name: string }>;
  brands: string[];
}

const EMPTY: SearchResponse = { products: [], categories: [], brands: [] };

export function SearchOverlay({ onClose }: { onClose: () => void }) {
  const { locale, dict } = useLocale();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  // The response is stored with the query it answers, so what is on screen
  // and whether we are still waiting are both derived rather than held in
  // their own state and reset from an effect.
  const [result, setResult] = useState<{ for: string; data: SearchResponse }>({
    for: "",
    data: EMPTY,
  });

  const trimmed = query.trim();
  const active = trimmed.length >= 2;
  const data = active && result.for === trimmed ? result.data : EMPTY;
  const loading = active && result.for !== trimmed;

  useEffect(() => {
    inputRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  // Debounced suggestion fetch. Aborts in-flight requests so a fast typist
  // never sees results for an earlier query land last.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(q)}&locale=${locale}`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error("search failed");
        setResult({ for: q, data: (await res.json()) as SearchResponse });
      } catch (err) {
        if ((err as Error).name !== "AbortError") setResult({ for: q, data: EMPTY });
      }
    }, 220);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, locale]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    onClose();
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  const hasResults =
    data.products.length > 0 || data.categories.length > 0 || data.brands.length > 0;

  return (
    <div
      className="fixed inset-0 z-[110] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={dict.nav.search}
    >
      <button
        type="button"
        className="absolute inset-0 animate-fade-in bg-ink/88 backdrop-blur-md"
        onClick={onClose}
        aria-label={dict.nav.close}
        tabIndex={-1}
      />

      <div className="relative mx-auto mt-0 w-full max-w-3xl px-4 pt-20 sm:pt-28">
        <form onSubmit={submit} className="animate-fade-up">
          <div className="flex items-center gap-3 rounded-2xl border border-line-2 bg-card px-4 shadow-[0_30px_80px_-30px_rgba(0,0,0,1)]">
            <SearchIcon className="shrink-0 text-gold" width={20} height={20} />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={dict.search.placeholder}
              className="h-14 flex-1 bg-transparent text-[15px] text-fg placeholder:text-faint focus:outline-none"
              aria-label={dict.nav.search}
              autoComplete="off"
              enterKeyHint="search"
            />
            {loading ? (
              <span className="h-4 w-4 shrink-0 animate-spin-slow rounded-full border-2 border-line-2 border-t-gold" />
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label={dict.nav.close}
              className="shrink-0 text-faint transition-colors hover:text-fg"
            >
              <CloseIcon />
            </button>
          </div>
        </form>

        {/* Results */}
        {query.trim().length >= 2 ? (
          <div className="animate-fade-in mt-3 max-h-[60vh] overflow-y-auto rounded-2xl border border-line-2 bg-card p-2 shadow-[0_30px_80px_-30px_rgba(0,0,0,1)]">
            {!hasResults && !loading ? (
              <div className="px-4 py-10 text-center">
                <p className="font-display text-sm">{dict.search.noResults}</p>
                <p className="mt-1.5 text-[13px] text-muted">{dict.search.noResultsBody}</p>
              </div>
            ) : null}

            {data.categories.length > 0 ? (
              <Group label={dict.shop.category}>
                {data.categories.map((c) => (
                  <Row
                    key={c.slug}
                    href={`/category/${c.slug}`}
                    onNavigate={onClose}
                    title={c.name}
                  />
                ))}
              </Group>
            ) : null}

            {data.brands.length > 0 ? (
              <Group label={dict.shop.brand}>
                {data.brands.map((b) => (
                  <Row
                    key={b}
                    href={`/shop?brand=${encodeURIComponent(b)}`}
                    onNavigate={onClose}
                    title={b}
                  />
                ))}
              </Group>
            ) : null}

            {data.products.length > 0 ? (
              <Group label={dict.search.suggestions}>
                {data.products.map((p) => (
                  <Row
                    key={p.slug}
                    href={`/product/${p.slug}`}
                    onNavigate={onClose}
                    title={p.name}
                    meta={p.brand}
                    trailing={money(p.price, locale)}
                  />
                ))}
              </Group>
            ) : null}

            {hasResults ? (
              <Link
                href={`/search?q=${encodeURIComponent(query.trim())}`}
                onClick={onClose}
                className="mt-1 flex items-center justify-center rounded-xl px-4 py-3 font-display text-[11px] uppercase tracking-[0.14em] text-gold transition-colors hover:bg-card-2"
              >
                {dict.search.viewAll}
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-1">
      <p className="px-4 pb-1 pt-3 font-display text-[10px] uppercase tracking-[0.18em] text-faint">
        {label}
      </p>
      {children}
    </div>
  );
}

function Row({
  href,
  title,
  meta,
  trailing,
  onNavigate,
}: {
  href: string;
  title: string;
  meta?: string;
  trailing?: string;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={cx(
        "flex items-center justify-between gap-3 rounded-xl px-4 py-2.5",
        "transition-colors hover:bg-card-2",
      )}
    >
      <span className="min-w-0">
        <span className="block truncate text-[14px] text-fg">{title}</span>
        {meta ? (
          <span className="block truncate text-[11px] text-faint">{meta}</span>
        ) : null}
      </span>
      {trailing ? (
        <span className="shrink-0 font-display text-[13px] text-muted">{trailing}</span>
      ) : null}
    </Link>
  );
}
