import Image from "next/image";
import type { CategorySlug } from "@/lib/types";

/* =========================================================================
   ProductArt
   -------------------------------------------------------------------------
   Real product photography is supplied per product by the admin as an image
   URL. Until a product has one, this renders deterministic branded artwork
   instead of a broken image or a grey "no photo" box.

   It is clearly artwork, not a photograph, so nothing here misrepresents
   what the customer is buying — and the catalogue still reads as designed
   rather than unfinished.
   ========================================================================= */

/** Stable hash so the same product always gets the same composition. */
function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** A simple glyph per category, drawn on the 120-unit grid. */
function CategoryGlyph({ category }: { category: CategorySlug }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (category) {
    case "car-electronics":
      return (
        <g {...common}>
          <rect x="24" y="34" width="72" height="46" rx="6" />
          <path d="M38 50h30M38 60h44M38 70h20" />
          <circle cx="86" cy="50" r="5" />
        </g>
      );
    case "interior-accessories":
      return (
        <g {...common}>
          <path d="M38 88V50a12 12 0 0 1 12-12h20a12 12 0 0 1 12 12v38" />
          <path d="M30 88h60" />
          <path d="M44 86V66h32v20" />
        </g>
      );
    case "exterior-accessories":
      return (
        <g {...common}>
          <path d="M20 72h80" />
          <path d="M28 72V62l12-16h40l12 16v10" />
          <circle cx="40" cy="78" r="6" />
          <circle cx="80" cy="78" r="6" />
        </g>
      );
    case "car-lighting":
      return (
        <g {...common}>
          <path d="M34 42a26 26 0 0 1 0 36Z" />
          <path d="M48 48h34M48 60h44M48 72h34" />
        </g>
      );
    case "phone-charging":
      return (
        <g {...common}>
          <rect x="44" y="26" width="32" height="56" rx="6" />
          <path d="M56 36h8" />
          <path d="M60 92v6" />
          <path d="M50 98h20" />
        </g>
      );
    case "car-cleaning-care":
      return (
        <g {...common}>
          <path d="M46 34h16l4 14H42Z" />
          <rect x="40" y="48" width="30" height="40" rx="5" />
          <path d="M70 42h12v10" />
          <path d="M50 62h10" />
        </g>
      );
    case "offroad-4x4":
      return (
        <g {...common}>
          <circle cx="36" cy="72" r="12" />
          <circle cx="84" cy="72" r="12" />
          <path d="M24 66V54h18l10-12h26l8 12h10v12" />
          <path d="M48 72h24" />
        </g>
      );
    case "smart-car-gadgets":
      return (
        <g {...common}>
          <circle cx="60" cy="58" r="16" />
          <path d="M60 30v8M60 78v8M32 58h8M80 58h8" />
          <path d="m40 38 6 6M80 38l-6 6M40 78l6-6M80 78l-6-6" />
        </g>
      );
    case "car-organizers":
      return (
        <g {...common}>
          <rect x="26" y="44" width="68" height="40" rx="5" />
          <path d="M26 58h68M50 58v26M72 58v26" />
          <path d="M44 44V36h32v8" />
        </g>
      );
    case "safety-emergency":
      return (
        <g {...common}>
          <path d="M60 28 32 40v18c0 16 11 29 28 36 17-7 28-20 28-36V40Z" />
          <path d="M60 48v20M50 58h20" />
        </g>
      );
    default:
      return (
        <g {...common}>
          <circle cx="60" cy="58" r="22" />
        </g>
      );
  }
}

export function ProductArt({
  seed,
  category,
  className,
  priority: _priority,
}: {
  seed: string;
  category: CategorySlug;
  className?: string;
  priority?: boolean;
}) {
  void _priority;
  const h = hash(seed);
  const angle = (h % 40) - 20; // -20..19 degrees of light sweep variation
  const glowX = 28 + (h % 44); // 28..71
  const glyphScale = 0.76 + ((h >> 5) % 9) / 100; // 0.76..0.84
  const drift = ((h >> 9) % 7) - 3; // -3..3 vertical nudge
  const uid = `pa-${(h % 100000).toString(36)}`;

  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="Product artwork placeholder"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1b2230" />
          <stop offset="55%" stopColor="#141a24" />
          <stop offset="100%" stopColor="#0d1117" />
        </linearGradient>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#d9a441" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#d9a441" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-sheen`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <pattern id={`${uid}-grid`} width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0H0v10" fill="none" stroke="#ffffff" strokeOpacity="0.035" strokeWidth="0.5" />
        </pattern>
      </defs>

      <rect width="120" height="120" fill={`url(#${uid}-bg)`} />
      <rect width="120" height="120" fill={`url(#${uid}-grid)`} />
      <ellipse cx={glowX} cy="46" rx="52" ry="42" fill={`url(#${uid}-glow)`} />
      <rect
        width="120"
        height="120"
        fill={`url(#${uid}-sheen)`}
        transform={`rotate(${angle} 60 60)`}
      />

      {/* Glyph, scaled in from the edges and nudged per product so two items
          in the same category never render an identical card. */}
      <g
        className="text-gold"
        opacity="0.92"
        transform={`translate(60 ${58 + drift}) scale(${glyphScale}) translate(-60 -58)`}
      >
        <CategoryGlyph category={category} />
      </g>

      {/* Floor reflection line, keeps the glyph from floating. */}
      <path d="M18 98h84" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="0.8" />
    </svg>
  );
}

/**
 * Renders the product's real photograph when it has one, and the generated
 * artwork when it doesn't.
 */
export function ProductImage({
  images,
  name,
  slug,
  category,
  sizes,
  priority = false,
  className = "",
}: {
  images: string[];
  name: string;
  slug: string;
  category: CategorySlug;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const src = images[0];
  if (!src) {
    return (
      <ProductArt
        seed={slug}
        category={category}
        className={`h-full w-full ${className}`}
        priority={priority}
      />
    );
  }
  return (
    <Image
      src={src}
      alt={name}
      fill
      sizes={sizes}
      priority={priority}
      loading={priority ? undefined : "lazy"}
      className={`object-cover ${className}`}
    />
  );
}
