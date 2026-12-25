import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingIncludes: { "/api/og": ["./assets/fonts/*.woff"] },
  images: {
    dangerouslyAllowSVG: true,
  },
};

export default nextConfig;
