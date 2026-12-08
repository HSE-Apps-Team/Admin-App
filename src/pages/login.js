import { useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import Image from "next/image";
import { signIn } from "next-auth/react";

import hseAppsLogo from "@/public/hse-apps-logo.png";

// Microsoft sign-in (see src/auth.js). People who aren't on either admin list
// are sent to hseapps.org by Auth.js, so they never come back here.
// Auth.js redirects here with ?error=... when something else goes wrong.
const ERRORS = {
  AccessDenied: "We couldn't check the admin list just now. Please try again.",
  Configuration: "Sign-in isn't set up correctly on the server. Contact the HSE Apps team.",
};

function MicrosoftLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}

export default function Login() {
  const router = useRouter();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const errorCode = typeof router.query.error === "string" ? router.query.error : "";
  const error = errorCode ? ERRORS[errorCode] || "Sign-in failed. Please try again." : "";

  const handleLogin = () => {
    setIsRedirecting(true);
    signIn("microsoft-entra-id", { redirectTo: "/" });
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
                <span className="text-[.85rem] text-muted">Sign in with your school Microsoft account.</span>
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

            <button
              type="button"
              onClick={handleLogin}
              disabled={isRedirecting}
              className="btn-primary flex items-center justify-center gap-2.5 py-3 text-[.92rem]"
            >
              <span className="flex rounded bg-white p-[3px]">
                <MicrosoftLogo />
              </span>
              {isRedirecting ? "Redirecting to Microsoft…" : "Sign in with Microsoft"}
            </button>
          </div>
        </main>
      </div>
    </>
  );
}
