import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the workspace root. Without it Turbopack walks up and finds the
  // lockfile in the user's home directory.
  turbopack: { root: import.meta.dirname },

  // Build a self-contained server for hosting on your own machine: Next
  // writes .next/standalone with server.js and only the node_modules it
  // actually needs, so the upload is a fraction of the repo and nothing has
  // to be installed on the host. See deploy/HOSTINGER.md.
  output: "standalone",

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
