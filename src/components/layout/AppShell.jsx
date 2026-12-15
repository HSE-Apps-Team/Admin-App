import React from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { signOut } from "next-auth/react";

import { fullName, initials, useCurrentUser } from "@/src/lib/user";

import hseAppsLogo from "@/public/hse-apps-logo.png";

const OUTREACH_URL = "https://royalsoutreach.com/admin";
const ROLL_CALL_URL = "https://royalrollcall.hseapps.org/admin";

/**
 * The shared page frame: royal blue header band with a red bottom stripe,
 * top nav, user chip, then the page content on the light gray background.
 *
 * Props:
 *   title     <title> text
 *   active    "home" | "schedule" (highlights the nav link)
 *   band      extra content inside the blue band, under the header (greeting, tabs)
 *   bandClass extra classes for the band (the Home page uses a deep bottom padding)
 *   width     max content width in px (1180 on Home, 1240 on Schedule)
 */
export default function AppShell({ title, active, band, bandClass = "", width = 1240, children }) {
  const user = useCurrentUser();

  const navLink = (isActive) =>
    `text-[.92rem] no-underline hover:text-white ${
      isActive ? "font-bold text-white border-b-2 border-white pb-0.5" : "font-medium text-band-text"
    }`;

  return (
    <>
      <Head>
        <title>{title ? `${title} · HSE Admin` : "HSE Admin"}</title>
      </Head>
      <div className="min-h-screen bg-page text-ink">
        <div className={`border-b-8 border-real-red bg-royal text-white ${bandClass}`}>
          <header
            className="mx-auto flex flex-wrap items-center gap-5 px-8 py-[18px]"
            style={{ maxWidth: width }}
          >
            <Link href="/" className="flex items-center gap-3 text-white no-underline">
              <span className="flex rounded-[10px] bg-white p-[5px]">
                <Image src={hseAppsLogo} alt="HSE Apps logo" width={36} height={36} className="h-9 w-9 object-contain" priority unoptimized />
              </span>
              <span className="text-[1.2rem] font-bold">HSE Admin</span>
            </Link>
            <span className="flex-grow" />
            <nav className="flex flex-wrap items-center gap-5" aria-label="Main">
              <Link href="/" className={navLink(active === "home")} aria-current={active === "home" ? "page" : undefined}>
                Home
              </Link>
              <Link
                href="/schedule/calendar"
                className={navLink(active === "schedule")}
                aria-current={active === "schedule" ? "page" : undefined}
              >
                Schedule App
              </Link>
              <a href={OUTREACH_URL} target="_blank" rel="noopener noreferrer" className={navLink(false)}>
                Royals Outreach <i className="bi bi-box-arrow-up-right text-[.75rem]" aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <a href={ROLL_CALL_URL} target="_blank" rel="noopener noreferrer" className={navLink(false)}>
                Royal Roll Call <i className="bi bi-box-arrow-up-right text-[.75rem]" aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </nav>
            <span className="flex items-center gap-2.5 rounded-full bg-white/[.12] py-1.5 pl-1.5 pr-2">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full bg-real-red text-[.8rem] font-bold text-white"
                aria-hidden="true"
              >
                {initials(user)}
              </span>
              <span className="text-[.88rem] font-semibold">{fullName(user) || user.email || " "}</span>
              <button type="button" onClick={() => signOut({ redirectTo: "/login" })} className="text-[.82rem] text-band-text underline hover:text-white">
                Sign out
              </button>
            </span>
          </header>
          {band}
        </div>
        {children}
      </div>
    </>
  );
}

export { OUTREACH_URL, ROLL_CALL_URL };
