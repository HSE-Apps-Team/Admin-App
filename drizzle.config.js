// drizzle-kit config for the HSE-SSOT Neon database.
//   npm run db:generate  writes SQL migrations to db/migrations from src/lib/ssot/schema.js (no database needed)
//   npm run db:migrate   applies them to SSOT_DATABASE_URL. Only run this against a database you mean to change.
// Load .env / .env.local the same way Next.js does, so SSOT_DATABASE_URL is found.
const { loadEnvConfig } = require("@next/env");
loadEnvConfig(process.cwd());

/** @type {import('drizzle-kit').Config} */
module.exports = {
  dialect: "postgresql",
  schema: "./src/lib/ssot/schema.js",
  out: "./db/migrations",
  dbCredentials: {
    url: process.env.SSOT_DATABASE_URL || "",
  },
  strict: true,
  verbose: true,
};
