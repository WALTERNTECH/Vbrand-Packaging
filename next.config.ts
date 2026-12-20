import type { NextConfig } from "next";

// The customer app and admin are client-rendered app shells backed by Supabase,
// so Cache Components / Partial Prefetching (static prerender of dynamic routes) are left off.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/media/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, immutable" }] },
    ];
  },
};

export default nextConfig;
