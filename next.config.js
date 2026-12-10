/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Bundle next-auth into pages-router API routes. Left external, Node's ESM loader
  // can't resolve its `next/server` import and /api/ssot/changes and /roster/apply crash.
  transpilePackages: ["next-auth"],
  // Inlined so the browser and middleware can read it (see src/lib/devMode.js).
  env: { DEV_MODE: process.env.DEV_MODE || "" },
}

module.exports = nextConfig
