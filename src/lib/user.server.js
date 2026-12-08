// Server-only: the signed-in user for a pages-router API request.
// Kept apart from ./user.js so client bundles never import src/auth.js.

import { auth } from "@/src/auth";
import { fromSession } from "./user";

export async function getRequestUser(req, res) {
  return fromSession(await auth(req, res));
}
