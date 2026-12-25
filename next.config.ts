import type { NextConfig } from "next";

import {
  createApiProxyRewrites,
  validateVercelApiConfiguration,
} from "./src/lib/api-proxy-config";

validateVercelApiConfiguration(
  process.env.VERCEL === "1",
  process.env.NEXT_PUBLIC_API_BASE_URL,
  process.env.API_PROXY_TARGET,
);

const nextConfig: NextConfig = {
  /* config options here */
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
  async rewrites() {
    // Server-only upstream; the browser only ever calls same-origin /api/v1.
    return createApiProxyRewrites(process.env.API_PROXY_TARGET);
  },
};

export default nextConfig;
