import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["192.168.0.106", "192.168.1.8"],
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
  },
  async redirects() {
    return [{ source: "/", destination: "/home", permanent: false }];
  },
  cacheComponents: true,
  partialPrefetching: true,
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
