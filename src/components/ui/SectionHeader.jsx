import React from "react";

// The icon tile + heading + subtitle used at the top of each card.
const TONES = {
  blue: "bg-tint text-royal",
  red: "bg-red-tint text-red-dark",
  dark: "bg-white/[.12] text-[#FF8A9A]",
};

export default function SectionHeader({ icon, tone = "blue", title, subtitle, size = "lg", dark = false, children }) {
  const tile = size === "lg" ? "h-11 w-11 text-[1.2rem]" : "h-[42px] w-[42px] text-[1.15rem]";
  const heading = size === "lg" ? "text-[1.4rem]" : "text-[1.15rem]";
  return (
    <div className="flex flex-wrap items-center gap-3.5">
      <span className={`flex shrink-0 items-center justify-center rounded-xl ${tile} ${TONES[tone]}`}>
        <i className={`bi ${icon}`} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-grow">
        <h2 className={`m-0 font-bold ${heading} ${dark ? "text-white" : "text-navy"}`}>{title}</h2>
        {subtitle && <span className="text-[.88rem] text-muted">{subtitle}</span>}
      </div>
      {children}
    </div>
  );
}
