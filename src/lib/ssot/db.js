// Server-only Drizzle client for the HSE-SSOT Neon database.
// Uses the Neon serverless Pool (WebSockets) because roster apply and reviews need real transactions.

import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";

import * as schema from "./schema";
import { HttpError } from "./http";

if (typeof window !== "undefined") {
  throw new Error("src/lib/ssot/db.js is server-only");
}

// Node < 22 has no global WebSocket.
neonConfig.webSocketConstructor = ws;

/**
 * Runs fn(db) with a fresh connection pool and always closes it. A pool per request
 * is the pattern Neon recommends for serverless functions (no connection outlives the request).
 */
export async function withSsotDb(fn) {
  const connectionString = process.env.SSOT_DATABASE_URL;
  if (!connectionString) {
    throw new HttpError(503, "HSE-SSOT isn't connected yet. Set SSOT_DATABASE_URL on the server.");
  }
  const pool = new Pool({ connectionString });
  try {
    const db = drizzle({ client: pool, schema });
    return await fn(db);
  } finally {
    await pool.end();
  }
}
