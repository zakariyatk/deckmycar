import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the workspace root. Without it Turbopack walks up and finds the
  // lockfile in the user's home directory.
  turbopack: { root: import.meta.dirname },

  // Opt-in self-contained build, for uploading the server by hand:
  // `npm run package` sets NEXT_STANDALONE=1 and Next writes
  // .next/standalone with server.js plus only the node_modules it needs.
  //
  // It is deliberately NOT the default. A host that builds from git and
  // runs `next start` cannot use a standalone build — Next warns that the
  // two do not work together — so leaving it on would break the Hostinger
  // pipeline. See deploy/HOSTINGER.md for both routes.
  output: process.env.NEXT_STANDALONE === "1" ? "standalone" : undefined,

  // Serve the app from a sub-path when NEXT_PUBLIC_BASE_PATH is set, e.g.
  // "/deckmycar" behind another site. Next inlines this at build time, so
  // the variable has to be present in the build environment, not only at
  // runtime. Unset means the app owns the whole origin.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,

  experimental: {
    serverActions: {
      // The product importer posts a whole CSV or JSON file through a server
      // action, and the default cap is 1 MB. 2 MB is roughly 8,000 product
      // rows, which is well past what this store needs while still being a
      // small enough body to parse in memory.
      bodySizeLimit: "2mb",
    },
  },
  reactStrictMode: true,
  images: {
    // Product imagery is supplied by the admin as absolute URLs (e.g. Supabase
    // Storage or a CDN). Add each host you actually use here before going live.
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co" },
      { protocol: "https", hostname: "images.unsplash.com" },
      // CJdropshipping's image CDN, so imported products show their own
      // photos. Hotlinking a supplier's CDN is a convenience, not a plan:
      // their URLs rotate and the bandwidth is theirs. Download the photos
      // and re-host them under /products/ before launch.
      { protocol: "https", hostname: "**.cjdropshipping.com" },
    ],
    formats: ["image/avif", "image/webp"],
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default nextConfig;
