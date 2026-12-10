// Who is signed in (Microsoft sign-in, see src/auth.js).
// Names come from the admin lists in HSE-SSOT, not from Microsoft.

import { useSession } from "next-auth/react";

import { DEV_MODE, DEV_USER } from "@/src/lib/devMode";

const NOBODY = Object.freeze({ firstName: "", lastName: "", email: null });

/** Session (from useSession or auth()) -> { firstName, lastName, email }. */
export function fromSession(session) {
  const u = session?.user;
  if (!u) return NOBODY;
  return { firstName: u.firstName || "", lastName: u.lastName || "", email: u.email || null };
}

/** Client side: the signed-in user. Names are empty for a moment while the session loads. */
export function useCurrentUser() {
  const { data } = useSession();
  return DEV_MODE ? DEV_USER : fromSession(data);
}

/** "Jennifer Smith". */
export function fullName(user) {
  return [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim();
}

/** "JS", or "?" while loading. */
export function initials(user) {
  const f = (user?.firstName || "").trim();
  const l = (user?.lastName || "").trim();
  return ((f[0] || "") + (l[0] || "")).toUpperCase() || "?";
}

/** The value stored in uploaded_by / reviewed_by audit columns. */
export function auditName(user) {
  return user?.email || fullName(user) || "Admin";
}
