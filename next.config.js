/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Bundle next-auth into pages-router API routes. Left external, Node's ESM loader
  // can't resolve its `next/server` import and /api/ssot/changes and /roster/apply crash.
  transpilePackages: ["next-auth"],
}

module.exports = nextConfig
