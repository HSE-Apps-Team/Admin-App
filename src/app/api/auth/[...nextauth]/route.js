// Auth.js endpoints (/api/auth/signin, /callback, /session, /signout, ...).
// The rest of the app uses the pages router; Auth.js v5 serves its routes from an App Router handler.
import { handlers } from "@/src/auth";

export const { GET, POST } = handlers;
