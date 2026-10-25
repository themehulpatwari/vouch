import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Google profile photos, from the backend's GET /auth/me
    remotePatterns: [new URL("https://lh3.googleusercontent.com/**")],
  },
  turbopack: {
    // Pin the root so a stray lockfile in a parent folder can't be picked up instead
    root: __dirname,
  },
};

export default nextConfig;
