import { apiHandler } from "@/src/lib/ssot/http";
import { withSsotDb } from "@/src/lib/ssot/db";
import { rosterStatus } from "@/src/lib/ssot/roster";

// GET /api/ssot/roster -> { activeCount, latest, recent: [3 most recent uploads] }
export default apiHandler({
  GET: () => withSsotDb((db) => rosterStatus(db)),
});
