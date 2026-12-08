// Who is signed in.
//
// Auth is still the shared password (see /api/auth and src/middleware.js), so
// there is no real identity yet: everyone is a generic "Admin". When Microsoft
// sign-in ships, return the person's first and last name (and email) here and
// the header chip, greeting and audit fields pick it up automatically.

export const GENERIC_USER = Object.freeze({ firstName: "Admin", lastName: "", email: null });

/** Client side: the signed-in user. */
export function useCurrentUser() {
  return GENERIC_USER;
}

/** Server side: the signed-in user for an API request. */
export function getRequestUser(/* req */) {
  return GENERIC_USER;
}

/** "Jennifer Smith", or just "Admin". */
export function fullName(user) {
  return [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim();
}

/** "JS", or "A" for the generic admin. */
export function initials(user) {
  const f = (user?.firstName || "").trim();
  const l = (user?.lastName || "").trim();
  return ((f[0] || "") + (l[0] || "")).toUpperCase() || "?";
}

/** The value stored in uploaded_by / reviewed_by audit columns. */
export function auditName(user) {
  return user?.email || fullName(user) || "Admin";
}
