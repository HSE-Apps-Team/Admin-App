import { apiHandler, requireBody } from "@/src/lib/ssot/http";
import { withSsotDb } from "@/src/lib/ssot/db";
import { previewRoster } from "@/src/lib/ssot/roster";

// A roster of a few thousand rows is well over Next's default 1mb body limit.
export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };

// POST /api/ssot/roster/preview { rows } -> what applying would change. Writes nothing.
export default apiHandler({
  POST: (req) => {
    const body = requireBody(req);
    return withSsotDb((db) => previewRoster(db, body));
  },
});
