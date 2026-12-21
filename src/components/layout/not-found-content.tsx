import Link from "next/link";
import { CATEGORIES } from "@/data/categories";
import { buttonClass } from "@/components/ui/primitives";
import { SearchIcon } from "@/components/ui/icons";

export function NotFoundContent() {
  return (
    <div className="shell flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="eyebrow text-gold">404</p>
      <h1 className="mt-4 text-[clamp(1.8rem,5vw,2.9rem)] leading-[1.1]">
        This road doesn&apos;t go anywhere.
      </h1>
      <p className="mt-4 max-w-md text-[14.5px] leading-relaxed text-muted">
        The page you asked for isn&apos;t here. It may have moved, or the product may no
        longer be listed.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/shop" className={buttonClass("primary", "md")}>
          Shop all products
        </Link>
        <Link href="/search" className={buttonClass("secondary", "md")}>
          <SearchIcon width={16} height={16} />
          Search
        </Link>
      </div>

      <div className="mt-12 w-full max-w-2xl border-t border-line pt-8">
        <p className="eyebrow mb-4 text-faint">Browse by category</p>
        <ul className="flex flex-wrap justify-center gap-2">
          {CATEGORIES.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/category/${c.slug}`}
                className="inline-block rounded-full border border-line-2 px-3.5 py-1.5 font-display text-[11px] uppercase tracking-[0.1em] text-muted transition-colors hover:border-gold hover:text-gold"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
