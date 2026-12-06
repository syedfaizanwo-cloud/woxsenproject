import type { NextConfig } from "next";

const backendUrl = (
  process.env.AGENTLOCK_BACKEND_URL || "http://localhost:8000"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["192.168.0.130"],
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    return [
      { source: "/v1/:path*", destination: `${backendUrl}/v1/:path*` },
      { source: "/ready", destination: `${backendUrl}/ready` },
      { source: "/health", destination: `${backendUrl}/health` },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
