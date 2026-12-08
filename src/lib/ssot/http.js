// Small helpers for the /api/ssot routes: method dispatch and consistent JSON errors.

export class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/** Maps Postgres errors we expect to friendly HTTP errors. */
function fromPg(err) {
  const code = err?.code || err?.cause?.code;
  const constraint = err?.constraint || err?.cause?.constraint || "";
  if (code === "23505") {
    if (constraint.includes("email")) return new HttpError(409, "That email is already in use.");
    return new HttpError(409, "That ID is already in use.");
  }
  if (code === "23514") return new HttpError(400, "A value didn't pass the database's rules. Check the fields and try again.");
  if (code === "23503") return new HttpError(409, "That record is still referenced by other data.");
  return null;
}

/**
 * export default apiHandler({ GET: async (req, res) => data, POST: ... })
 * A handler's return value is sent as JSON with status 200.
 */
export function apiHandler(methods) {
  return async function handler(req, res) {
    const fn = methods[req.method];
    if (!fn) {
      res.setHeader("Allow", Object.keys(methods));
      return res.status(405).json({ message: `Method ${req.method} not allowed` });
    }
    try {
      const data = await fn(req, res);
      if (!res.headersSent) res.status(200).json(data ?? { ok: true });
    } catch (err) {
      const httpErr = err instanceof HttpError ? err : fromPg(err);
      if (httpErr) {
        return res.status(httpErr.status).json({ message: httpErr.message, ...(httpErr.extra || {}) });
      }
      console.error(`[ssot] ${req.method} ${req.url} failed:`, err);
      return res.status(500).json({ message: "Something went wrong talking to HSE-SSOT. Please try again." });
    }
  };
}

export function requireBody(req) {
  if (!req.body || typeof req.body !== "object") throw new HttpError(400, "Expected a JSON body.");
  return req.body;
}
