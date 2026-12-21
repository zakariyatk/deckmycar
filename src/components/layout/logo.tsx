import Link from "next/link";

/**
 * Wordmark. The mark is a stylised speed chevron over a wheel arch — it reads
 * as automotive at 24px, which a literal car silhouette does not.
 */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="dmc-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e9bc63" />
          <stop offset="100%" stopColor="#c2902f" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="8.5" stroke="url(#dmc-mark)" strokeWidth="1.5" />
      <path
        d="M8 21.5c0-5.25 3.8-9.5 8.5-9.5s8.5 4.25 8.5 9.5"
        stroke="url(#dmc-mark)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="m10.5 9.5 5 4.6M21.5 9.5l-5 4.6"
        stroke="url(#dmc-mark)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="16.5" cy="21.8" r="2.1" fill="url(#dmc-mark)" />
    </svg>
  );
}

export function Logo({
  tagline,
  showTagline = false,
}: {
  tagline?: string;
  showTagline?: boolean;
}) {
  return (
    <Link
      href="/"
      className="group flex items-center gap-2.5"
      aria-label="DeckMyCar — home"
    >
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[17px] font-bold tracking-[0.02em] text-fg">
          Deck<span className="text-gold">My</span>Car
        </span>
        {showTagline && tagline ? (
          <span className="mt-1 font-display text-[8.5px] uppercase tracking-[0.26em] text-faint">
            {tagline}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
