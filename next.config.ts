import type { NextConfig } from "next";
if (process.env.CF_PAGES && process.env.CONTENT_PREVIEW === "true")
  throw new Error(
    "Editorial draft preview must not be built on Cloudflare Pages.",
  );
const config: NextConfig = {
  output: "export",
  // Local setup uses this loopback alias as well as Next.js's default localhost.
  allowedDevOrigins: ["127.0.0.1"],
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
};
export default config;
