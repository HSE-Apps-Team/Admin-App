import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import AppShell, { OUTREACH_URL, ROLL_CALL_URL } from "@/src/components/layout/AppShell";
import ReviewChanges from "@/src/components/home/ReviewChanges";
import RosterUpload from "@/src/components/home/RosterUpload";
import Admins from "@/src/components/home/Admins";
import RosterTable from "@/src/components/home/RosterTable";
import { useCurrentUser } from "@/src/lib/user";
import { nf } from "@/src/lib/ssot/client";

import hseAppsLogo from "@/public/hse-apps-logo.png";
import outreachLogo from "@/public/royals-outreach-logo.png";
import rollCallLogo from "@/public/royal-roll-call-logo.png";

function greeting(hour) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function Tile({ href, external, title, icon, logo, arrow }) {
  const inner = (
    <>
      <span className="flex items-center justify-between">
        {logo ? (
          <Image src={logo} alt="" width={36} height={36} className="h-9 w-9 object-contain" unoptimized />
        ) : (
          <i className={`bi ${icon} text-[1.4rem] text-royal`} aria-hidden="true" />
        )}
        <i className={`bi ${arrow} text-faint`} aria-hidden="true" />
      </span>
      <span className="text-[1.05rem] font-bold">
        {title}
        {external && <span className="sr-only"> (opens in a new tab)</span>}
      </span>
    </>
  );
  const cls =
    "flex flex-col gap-2.5 rounded-2xl bg-white p-5 text-navy no-underline shadow-tile transition-transform hover:-translate-y-0.5 hover:text-navy";
  if (external)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {inner}
      </a>
    );
  if (href.startsWith("#"))
    return (
      <a href={href} className={cls}>
        {inner}
      </a>
    );
  return (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  );
}

export default function Home() {
  const user = useCurrentUser();
  const [hello, setHello] = useState("Welcome");
  const [openCount, setOpenCount] = useState(null);
  const onOpenCount = useCallback((n) => setOpenCount(n), []);

  // Time of day comes from the browser, so set it after mount (avoids a hydration mismatch).
  useEffect(() => setHello(greeting(new Date().getHours())), []);

  const band = (
    <div className="mx-auto max-w-[1180px] px-8 pt-8">
      <h1 className="m-0 text-[2.5rem] font-bold leading-tight">
        {hello}
        {user.firstName ? `, ${user.firstName}` : ""}.
      </h1>
      <p className="mb-0 mt-2 text-[1.05rem] text-band-text">Everything you manage is on this page</p>
    </div>
  );

  return (
    <AppShell title="Home" active="home" band={band} bandClass="pb-28" width={1180}>
      <main className="mx-auto -mt-[84px] flex max-w-[1180px] flex-col gap-9 px-8 pb-[72px]">
        <nav className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]" aria-label="Shortcuts">
          <a
            href="#review"
            className="flex flex-col gap-2.5 rounded-2xl bg-real-red p-5 text-white no-underline shadow-tile-strong transition-transform hover:-translate-y-0.5 hover:text-white"
          >
            <span className="flex items-center justify-between">
              <i className="bi bi-inbox-fill text-[1.4rem]" aria-hidden="true" />
              {openCount != null && (
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[.8rem] font-bold text-red-dark" aria-label={`${openCount} to review`}>
                  {nf(openCount)}
                </span>
              )}
            </span>
            <span className="text-[1.05rem] font-bold">Review changes</span>
          </a>
          <Tile href="#roster" title="Upload roster" icon="bi-cloud-arrow-up-fill" arrow="bi-arrow-down" />
          <Tile href="#admins" title="Admins" icon="bi-shield-lock-fill" arrow="bi-arrow-down" />
          <Tile href="#roster-table" title="Browse roster" icon="bi-people-fill" arrow="bi-arrow-down" />
          <Tile href="/schedule/calendar" title="Schedule Admin" logo={hseAppsLogo} arrow="bi-arrow-right" />
          <Tile href={OUTREACH_URL} external title="Royals Outreach" logo={outreachLogo} arrow="bi-box-arrow-up-right" />
          <Tile href={ROLL_CALL_URL} external title="Royal Roll Call" logo={rollCallLogo} arrow="bi-box-arrow-up-right" />
        </nav>

        <ReviewChanges onOpenCount={onOpenCount} />
        <RosterUpload />
        <Admins />
        <RosterTable />
      </main>
    </AppShell>
  );
}