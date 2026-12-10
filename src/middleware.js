import { NextResponse } from "next/server";

import { auth } from "@/src/auth";
import { DEV_MODE } from "@/src/lib/devMode";

// Every page and API route needs a Microsoft session (see src/auth.js), except the
// login page and Auth.js's own /api/auth/* routes. Signed-out page requests go to
// /login; signed-out API requests get a 401.
const requireSignIn = auth((req) => {
  const { pathname } = req.nextUrl;
  const signedIn = Boolean(req.auth?.user);

  if (pathname.startsWith("/api/auth")) return NextResponse.next();

  if (pathname === "/login") {
    return signedIn ? NextResponse.redirect(new URL("/", req.url)) : NextResponse.next();
  }

  if (!signedIn) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ message: "Your session has ended. Sign in again." }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // Debug headers read by /api/middleware-status.
  const res = NextResponse.next();
  res.headers.set("x-middleware-cache", "no-cache");
  res.headers.set("x-middleware-path", pathname);
  res.headers.set("x-middleware-method", req.method);
  return res;
});

// DEV_MODE (src/lib/devMode.js): no sign-in at all; /login just goes home.
function devMode(req) {
  if (req.nextUrl.pathname === "/login") return NextResponse.redirect(new URL("/", req.url));
  return NextResponse.next();
}

if (DEV_MODE) console.warn("[auth] DEV_MODE is on: Microsoft sign-in is disabled.");

export default DEV_MODE ? devMode : requireSignIn;

export const config = {
  // Skip Next's build output and any path with a file extension (static files in /public).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.[\\w]+$).*)"],
};
