import React from "react";

import { DAY_TYPES, dayTypeStyle } from "./dayStyles";

// One day in the month grid. Left click = start date, right click = end date.
// Shows the stored DayCache type and that day's events in their event type colors.

const toDate = (d) => {
  if (!d) return null;
  if (d instanceof Date) return d;
  if (typeof d === "string") return new Date(d); // 'YYYY-MM-DD' or ISO strings
  return null;
};

const isSameDay = (d1, d2) =>
  d1 instanceof Date &&
  d2 instanceof Date &&
  d1.getDate() === d2.getDate() &&
  d1.getMonth() === d2.getMonth() &&
  d1.getFullYear() === d2.getFullYear();

const MAX_CHIPS = 2;

export default function DayCell({
  day,
  month,
  year,
  onClick,
  onRightClick,
  selectedDate,
  selectedEndDate,
  isCurrentMonth,
  dayType,
  dayEvents = [],
}) {
  if (typeof day !== "number" || typeof month !== "number" || typeof year !== "number") {
    return <div className="min-h-[84px]" />;
  }

  const dateObj = new Date(year, month, day);
  const selectedDateObj = toDate(selectedDate);
  const selectedEndDateObj = toDate(selectedEndDate);

  // Stored type wins. Unset days fall back to the Weekend (blank) look, like before.
  const style = dayTypeStyle(dayType) || { ...DAY_TYPES.Weekend, label: "" };

  // Selection: start and end get a heavy navy border, days in between a lighter one.
  let border = `1px solid ${style.bd}`;
  let selection = "";
  if (selectedDateObj && selectedEndDateObj) {
    if (isSameDay(dateObj, selectedDateObj)) {
      border = "3px solid #0B264F";
      selection = "start";
    } else if (isSameDay(dateObj, selectedEndDateObj)) {
      border = "3px solid #0B264F";
      selection = "end";
    } else if (dateObj > selectedDateObj && dateObj < selectedEndDateObj) {
      border = "2px solid #6F86AD";
      selection = "in range";
    }
  }

  const today = isSameDay(dateObj, new Date());
  const shown = dayEvents.slice(0, MAX_CHIPS);
  const extra = dayEvents.length - shown.length;
  const label = dateObj.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return (
    <button
      type="button"
      title={style.label || undefined}
      aria-label={`${label}${style.label ? `, ${style.label}` : ""}${dayEvents.length ? `, ${dayEvents.length} events` : ""}${
        selection ? `, ${selection}` : ""
      }`}
      aria-pressed={selection === "start" || selection === "end"}
      onClick={() => onClick(dateObj)}
      onContextMenu={(e) => {
        e.preventDefault();
        if (onRightClick) onRightClick(dateObj);
      }}
      className="flex min-h-[84px] min-w-0 flex-col gap-1 rounded-[10px] p-2 text-left transition-[filter] hover:brightness-[.97]"
      style={{ background: style.bg, border, opacity: isCurrentMonth ? 1 : 0.45 }}
    >
      <span className="flex w-full items-center justify-between gap-1">
        <span
          className="rounded-full px-[7px] text-[.9rem] font-bold"
          style={{ color: today ? "#FFFFFF" : "#1B2333", background: today ? "#D10F2F" : "transparent" }}
        >
          {day}
        </span>
        {style.label && (
          <span className="truncate text-[.66rem] font-bold" style={{ color: style.fg }}>
            {style.label}
          </span>
        )}
      </span>
      {shown.map((ev, i) => (
        <span
          key={i}
          className="max-w-full truncate rounded-[5px] px-1.5 py-0.5 text-[.66rem] font-semibold text-white"
          style={{ background: ev.color }}
        >
          {ev.name}
        </span>
      ))}
      {extra > 0 && <span className="text-[.66rem] font-semibold text-muted">+{extra} more</span>}
    </button>
  );
}
