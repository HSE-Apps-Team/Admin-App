import { apiHandler, requireBody } from "@/src/lib/ssot/http";
import { withSsotDb } from "@/src/lib/ssot/db";
import { applyRoster } from "@/src/lib/ssot/roster";
import { auditName, getRequestUser } from "@/src/lib/user";

export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };

// POST /api/ssot/roster/apply { fileName, rows, confirmLargeDeactivation? }
// Re-validates and re-diffs on the server, then applies everything in one transaction.
export default apiHandler({
  POST: (req) => {
    const body = requireBody(req);
    const by = auditName(getRequestUser(req));
    return withSsotDb((db) => applyRoster(db, body, by));
  },
});
