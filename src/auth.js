// Microsoft sign-in (Auth.js v5 with Microsoft Entra ID).
//
// Only people listed in school_admin_data or other_app_admin (HSE-SSOT) get in.
// Anyone else is sent to NOT_ADMIN_URL. Sessions are JWT cookies (no session table),
// and admin status is re-checked every RECHECK_MS, so removing someone from the admin
// lists signs them out within a few minutes.
//
// Env: AUTH_SECRET, AUTH_MICROSOFT_ENTRA_ID_ID, AUTH_MICROSOFT_ENTRA_ID_SECRET,
//      AUTH_MICROSOFT_ENTRA_TENANT_ID, SSOT_DATABASE_URL.

import NextAuth from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";

import { findAdmin } from "@/src/lib/ssot/adminLookup";

export const NOT_ADMIN_URL = "https://hseapps.org";
const RECHECK_MS = 5 * 60 * 1000;

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 }, // 12 hours
  pages: { signIn: "/login", error: "/login" },
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
      issuer: `https://login.microsoftonline.com/${process.env.AUTH_MICROSOFT_ENTRA_TENANT_ID}/v2.0`,
      // The default profile also downloads the profile photo into the cookie; we don't need it.
      // School accounts don't always send `email`, but their sign-in name is the email address.
      profile: (p) => ({
        id: p.sub,
        name: p.name,
        email: String(p.email || p.preferred_username || p.upn || "").toLowerCase(),
      }),
    }),
  ],
  callbacks: {
    // Not an admin: Auth.js sends this URL through the redirect callback below.
    async signIn({ user }) {
      return (await findAdmin(user?.email)) ? true : NOT_ADMIN_URL;
    },

    // Default same-origin rule, plus the one outside URL we send non-admins to.
    redirect({ url, baseUrl }) {
      if (url === NOT_ADMIN_URL) return url;
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      try {
        if (new URL(url).origin === baseUrl) return url;
      } catch {}
      return baseUrl;
    },

    async jwt({ token, user }) {
      const stale = !token.checkedAt || Date.now() - token.checkedAt > RECHECK_MS;
      if (!user && !stale) return token;

      let admin;
      try {
        admin = await findAdmin(user?.email || token.email);
      } catch (err) {
        // Database unreachable: keep the session and try again on the next request.
        console.error("[auth] admin re-check failed:", err);
        return token;
      }
      if (!admin) return null; // removed from the admin lists: end the session

      return {
        ...token,
        email: admin.email,
        firstName: admin.firstName,
        lastName: admin.lastName,
        checkedAt: Date.now(),
      };
    },

    session({ session, token }) {
      session.user = {
        ...session.user,
        email: token.email,
        firstName: token.firstName || "",
        lastName: token.lastName || "",
      };
      return session;
    },
  },
});
