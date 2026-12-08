import { apiHandler, requireBody } from "@/src/lib/ssot/http";
import { withSsotDb } from "@/src/lib/ssot/db";
import { addAdmin, listAdmins, removeAdmin, updateAdmin } from "@/src/lib/ssot/admins";

// GET    /api/ssot/admins                                   -> { school: [...], other: [...] }
// POST   /api/ssot/admins { list, id, fName, lName, email }  add
// PUT    /api/ssot/admins { list, originalId, id, fName, lName, email }  edit
// DELETE /api/ssot/admins { list, id }                       remove (blocked for the last admin)
// list is "school" (school_admin_data) or "other" (other_app_admin).
export default apiHandler({
  GET: () => withSsotDb((db) => listAdmins(db)),
  POST: (req) => {
    const body = requireBody(req);
    return withSsotDb((db) => addAdmin(db, body));
  },
  PUT: (req) => {
    const body = requireBody(req);
    return withSsotDb((db) => updateAdmin(db, body));
  },
  DELETE: (req) => {
    const body = requireBody(req);
    return withSsotDb((db) => removeAdmin(db, body));
  },
});
