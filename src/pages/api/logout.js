import { serialize } from "cookie";

// Clears the adminToken cookie set by /api/auth (same name, path and flags).
export default function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ message: "Method not allowed" });
  }

  res.setHeader(
    "Set-Cookie",
    serialize("adminToken", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV !== "development",
      maxAge: 0,
      expires: new Date(0),
      sameSite: "strict",
      path: "/",
    })
  );
  return res.status(200).json({ success: true });
}
