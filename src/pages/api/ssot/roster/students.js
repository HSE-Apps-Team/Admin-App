import { apiHandler } from "@/src/lib/ssot/http";
import { withSsotDb } from "@/src/lib/ssot/db";
import { listStudents } from "@/src/lib/ssot/roster";

// GET /api/ssot/roster/students?q=&status=active|inactive|all&gradYear=&source=roster|manual
//                              &sort=lName|fName|studentId|email|gradYear|addedAt&dir=asc|desc&page=&pageSize=25|50|100
//     add all=1 to get every match (up to 10,000) for a download.
// -> { rows, total, page, pages, pageSize, gradYears, counts: { active, inactive } }
export default apiHandler({
  GET: (req) => withSsotDb((db) => listStudents(db, req.query || {})),
});
