import { apiHandler, HttpError, requireBody } from "@/src/lib/ssot/http";
import { withSsotDb } from "@/src/lib/ssot/db";
import { approveChanges, editChange, listChanges, undoChange } from "@/src/lib/ssot/changes";
import { auditName, getRequestUser } from "@/src/lib/user";

// GET  /api/ssot/changes?status=open|reviewed&app=&action=&days=
// POST /api/ssot/changes { op: "approve", ids: [..] }
//                        { op: "edit", id, student: { fName, lName, email, gradYear } }
//                        { op: "undo", id }
export default apiHandler({
  GET: (req) => withSsotDb((db) => listChanges(db, req.query || {})),
  POST: (req) => {
    const body = requireBody(req);
    const reviewer = auditName(getRequestUser(req));
    return withSsotDb((db) => {
      switch (body.op) {
        case "approve":
          return approveChanges(db, body.ids, reviewer);
        case "edit":
          return editChange(db, body.id, body.student, reviewer);
        case "undo":
          return undoChange(db, body.id, reviewer);
        default:
          throw new HttpError(400, "Unknown op. Use approve, edit or undo.");
      }
    });
  },
});
