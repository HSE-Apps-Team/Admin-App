import { useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import Image from "next/image";

import hseAppsLogo from "@/public/hse-apps-logo.png";

// Shared-password login. The request and cookie flow are unchanged:
// POST /api/auth { password } sets the adminToken cookie, then we go to "/".
export default function Login() {
  const [password, setPassword] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsChecking(true);
    setError("");

    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      });

      const data = await response.json();

      if (response.ok) {
        router.push("/");
      } else {
        setError(data.message || "Invalid password");
      }
    } catch (err) {
      setError("Authentication failed. Please try again.");
      console.error("Auth error:", err);
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <>
      <Head>
        <title>Sign in · HSE Admin</title>
      </Head>
      <div className="flex min-h-screen flex-col bg-page">
        <div className="h-[38vh] min-h-[220px] border-b-8 border-real-red bg-royal" />
        <main className="-mt-[22vh] flex flex-1 justify-center px-4 pb-16">
          <div className="flex h-fit w-full max-w-[400px] flex-col gap-6 rounded-card bg-white p-8 shadow-tile-strong">
            <div className="flex items-center gap-3">
              <span className="flex rounded-[10px] bg-tint p-[5px]">
                <Image src={hseAppsLogo} alt="HSE Apps logo" width={40} height={40} className="h-10 w-10 object-contain" priority unoptimized />
              </span>
              <div className="flex flex-col">
                <span className="text-[1.3rem] font-bold text-navy">HSE Admin</span>
                <span className="text-[.85rem] text-muted">Sign in to manage HSE Apps.</span>
              </div>
            </div>

            {error && (
              <div
                className="flex items-center gap-2 rounded-xl border border-red-line bg-red-wash px-4 py-3 text-[.88rem] text-red-dark"
                role="alert"
              >
                <i className="bi bi-exclamation-octagon-fill" aria-hidden="true" />
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              <label htmlFor="password" className="lbl">
                Password
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="fld"
                  autoComplete="current-password"
                  autoFocus
                  required
                />
              </label>

              <button type="submit" disabled={isChecking} className="btn-primary py-3 text-[.92rem]">
                {isChecking ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </div>
        </main>
      </div>
    </>
  );
}
