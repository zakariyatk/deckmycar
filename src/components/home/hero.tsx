import Link from "next/link";
import Image from "next/image";
import { buttonClass } from "../ui/primitives";
import type { Dict } from "@/lib/i18n/dictionary";

/* =========================================================================
   Hero
   -------------------------------------------------------------------------
   `backgroundImage` is the slot for real automotive photography — a wide
   cinematic shot, ideally 2400px and under 300KB as AVIF/WebP. Drop it in
   /public/images/hero.jpg and pass the path, or set it from the admin.

   Until then the section renders a composed scene (lit floor, rim-lit
   silhouette, atmosphere) rather than an empty box, so the page reads as
   finished at every stage.
   ========================================================================= */

export function Hero({
  dict,
  backgroundImage,
}: {
  dict: Dict;
  backgroundImage?: string | null;
}) {
  return (
    <section className="relative isolate overflow-hidden">
      {/* ---------- Backdrop ---------- */}
      <div className="absolute inset-0 -z-10">
        {backgroundImage ? (
          <>
            <Image
              src={backgroundImage}
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/75 to-ink/35" />
            <div className="absolute inset-0 bg-gradient-to-r from-ink/85 to-transparent rtl:bg-gradient-to-l" />
          </>
        ) : (
          <ComposedBackdrop />
        )}
      </div>

      {/* ---------- Content ---------- */}
      <div className="shell relative flex min-h-[560px] flex-col justify-center py-20 sm:min-h-[640px] lg:min-h-[76vh] lg:py-28">
        <div className="max-w-2xl">
          <p className="eyebrow animate-fade-up mb-5">{dict.tagline}</p>

          <h1
            className="animate-fade-up text-[clamp(2.3rem,6.4vw,4.4rem)] leading-[1.02]"
            style={{ animationDelay: "60ms" }}
          >
            {dict.hero.headline}
          </h1>

          <p
            className="animate-fade-up mt-6 max-w-xl text-[15px] leading-relaxed text-muted sm:text-[16.5px]"
            style={{ animationDelay: "120ms" }}
          >
            {dict.hero.sub}
          </p>

          <div
            className="animate-fade-up mt-9 flex flex-wrap items-center gap-3"
            style={{ animationDelay: "180ms" }}
          >
            <Link href="/shop" className={buttonClass("primary", "lg")}>
              {dict.hero.primary}
            </Link>
            <Link href="/#categories" className={buttonClass("secondary", "lg")}>
              {dict.hero.secondary}
            </Link>
          </div>
        </div>
      </div>

      {/* Fade into the next section so there is no hard seam. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink to-transparent" />
    </section>
  );
}

/* ------------------------------------------------------------------------ */

function ComposedBackdrop() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-ink">
      {/* Atmosphere */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 90% at 72% 18%, rgba(217,164,65,0.16) 0%, rgba(217,164,65,0) 55%)," +
            "radial-gradient(90% 70% at 20% 90%, rgba(90,169,230,0.09) 0%, rgba(90,169,230,0) 60%)",
        }}
      />

      {/* Fine grid, barely there — reads as engineered rather than decorative */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.5]" aria-hidden="true">
        <defs>
          <pattern id="hero-grid" width="64" height="64" patternUnits="userSpaceOnUse">
            <path
              d="M64 0H0v64"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.022"
              strokeWidth="1"
            />
          </pattern>
          <radialGradient id="hero-grid-mask" cx="50%" cy="40%" r="62%">
            <stop offset="0%" stopColor="#fff" stopOpacity="1" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="hero-mask">
            <rect width="100%" height="100%" fill="url(#hero-grid-mask)" />
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="url(#hero-grid)" mask="url(#hero-mask)" />
      </svg>

      {/* Vehicle silhouette, rim-lit. Sits bottom-right so the headline keeps
          the optical weight on the start side in both LTR and RTL. */}
      <svg
        className="absolute bottom-[8%] end-[-6%] h-auto w-[132%] max-w-none opacity-90 sm:end-[-2%] sm:w-[94%] lg:bottom-[10%] lg:w-[64%]"
        viewBox="0 0 900 340"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="car-body" x1="0.1" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#222a38" />
            <stop offset="60%" stopColor="#151b25" />
            <stop offset="100%" stopColor="#0c1016" />
          </linearGradient>
          <linearGradient id="car-rim" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#d9a441" stopOpacity="0" />
            <stop offset="28%" stopColor="#e9bc63" stopOpacity="0.95" />
            <stop offset="72%" stopColor="#d9a441" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#d9a441" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="car-glass" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stopColor="#5aa9e6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#5aa9e6" stopOpacity="0.04" />
          </linearGradient>
          <radialGradient id="floor-pool" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#d9a441" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#d9a441" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Pool of light on the floor */}
        <ellipse cx="450" cy="300" rx="400" ry="44" fill="url(#floor-pool)" />

        {/* Body — a low, wide crossover profile */}
        <path
          d="M78 236c-6-26 2-48 24-58l96-16 68-54c16-13 36-20 57-20h168c26 0 51 10 70 28l62 58 102 20c26 5 42 24 40 46l-2 18H80Z"
          fill="url(#car-body)"
        />

        {/* Rim light along the roof and shoulder */}
        <path
          d="M266 108c16-13 36-20 57-20h168c26 0 51 10 70 28l62 58"
          stroke="url(#car-rim)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M102 178l96-16"
          stroke="url(#car-rim)"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.55"
        />

        {/* Glasshouse */}
        <path
          d="M290 112c12-9 26-14 41-14h60v64h-134Z"
          fill="url(#car-glass)"
        />
        <path
          d="M410 98h78c19 0 37 7 51 20l26 24h-155Z"
          fill="url(#car-glass)"
        />

        {/* Wheel arches and wheels */}
        <circle cx="258" cy="236" r="62" fill="#0a0d12" />
        <circle cx="258" cy="236" r="44" fill="none" stroke="#2a3342" strokeWidth="7" />
        <circle cx="258" cy="236" r="17" fill="#1a212c" />
        <circle cx="650" cy="236" r="62" fill="#0a0d12" />
        <circle cx="650" cy="236" r="44" fill="none" stroke="#2a3342" strokeWidth="7" />
        <circle cx="650" cy="236" r="17" fill="#1a212c" />

        {/* Headlight signature, set into the front wing rather than floating
            past it, so it still reads correctly when the SVG is cropped. */}
        <path
          d="M786 188h44c12 0 19 7 19 16 0 6-4 10-11 10h-52Z"
          fill="#e9bc63"
          opacity="0.88"
        />
        <path
          d="M790 176h40"
          stroke="#e9bc63"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.45"
        />

        {/* Ground line */}
        <path d="M40 296h820" stroke="#ffffff" strokeOpacity="0.07" strokeWidth="1.5" />
      </svg>

      {/* Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(130% 100% at 50% 45%, rgba(9,11,16,0) 40%, rgba(9,11,16,0.85) 100%)",
        }}
      />
    </div>
  );
}
