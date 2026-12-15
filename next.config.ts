import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["three"],
  // A stray package-lock.json exists in the parent folder; pin the root to this project.
  turbopack: { root: __dirname },
};

export default nextConfig;
