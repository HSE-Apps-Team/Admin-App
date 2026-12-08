import { NextResponse } from "next/server";

import { auth } from "@/src/auth";

// Every page and API route needs a Microsoft session (see src/auth.js), except the
// login page and Auth.js's own /api/auth/* routes. Signed-out page requests go to
// /login; signed-out API requests get a 401.
export default auth((req) => {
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

export const config = {
  // Skip Next's build output and any path with a file extension (static files in /public).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.[\\w]+$).*)"],
};
