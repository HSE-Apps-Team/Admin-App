import React from "react";
import Link from "next/link";

import AppShell from "./AppShell";

// Order and routes are fixed by the makeover prompt.
const TABS = [
  { key: "calendar", href: "/schedule/calendar", label: "Calendar", icon: "bi-calendar3" },
  { key: "bell", href: "/schedule", label: "Bell Schedules", icon: "bi-bell" },
  { key: "special", href: "/schedule/special", label: "Special Schedules", icon: "bi-stars" },
  { key: "announcements", href: "/schedule/announcements", label: "Announcements", icon: "bi-megaphone" },
];

/** Schedule App pages: the shared header plus the "Schedule App" title and tabs in the band. */
export default function ScheduleLayout({ tab, title, children }) {
  const band = (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-[18px] px-8 pt-3">
      <h1 className="m-0 text-[2rem] font-bold">Schedule App</h1>
      <nav className="flex flex-wrap gap-1.5" aria-label="Schedule App sections">
        {TABS.map((t) => {
          const isActive = t.key === tab;
          return (
            <Link
              key={t.key}
              href={t.href}
              aria-current={isActive ? "page" : undefined}
              className={`rounded-t-xl px-5 py-3 text-[.92rem] no-underline ${
                isActive ? "bg-page font-bold text-navy" : "font-semibold text-white hover:bg-white/10"
              }`}
            >
              <i className={`bi ${t.icon} mr-2`} aria-hidden="true" />
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );

  return (
    <AppShell title={title} active="schedule" band={band} width={1240}>
      <main className="mx-auto flex max-w-[1240px] flex-col gap-8 px-8 pb-20 pt-8">{children}</main>
    </AppShell>
  );
}
