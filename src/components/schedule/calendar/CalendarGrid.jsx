import React, { useEffect, useState } from "react";

import DayCell from "./DayCell";
import { DAY_TYPES } from "./dayStyles";

// The month grid. Requests (unchanged from the old Calendar component), on month change and refresh:
//   GET /api/schedule/dayCache?month={1-12}&year={yyyy}
//   GET /api/schedule/events2
//   GET /api/schedule/eventTypes

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const UNTYPED_EVENT_COLOR = "#5B6475";

export default function CalendarGrid({
  month,
  setMonth,
  selectedDate,
  setSelectedDate,
  selectedEndDate,
  setSelectedEndDate,
  refreshHelper,
}) {
  const [dayCache, setDayCache] = useState([]);
  const [events, setEvents] = useState([]);
  const [eventTypes, setEventTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!month) return;
    let cancelled = false;
    const year = month.getFullYear?.();
    const monthIndex = month.getMonth?.() + 1; // API expects 1-based month
    if (year === undefined || monthIndex === undefined) return;
    setLoading(true);
    setError("");

    const fetchDayCache = async () => {
      try {
        const res = await fetch(`/api/schedule/dayCache?month=${monthIndex}&year=${year}`);
        if (res.ok) {
          const data = await res.json();
          // Flatten days for easy lookup
          const daysMap = {};
          data.forEach((entry) => {
            entry.days.forEach((d) => {
              daysMap[`${entry.year}-${entry.month}-${d.day}`] = d.dayType;
            });
          });
          if (!cancelled) setDayCache(daysMap);
        } else {
          if (!cancelled) {
            setDayCache([]);
            setError("Couldn't load day types for this month.");
          }
        }
      } catch {
        if (!cancelled) {
          setDayCache([]);
          setError("Couldn't load day types for this month.");
        }
      }
    };

    const fetchEvents = async () => {
      try {
        const res = await fetch(`/api/schedule/events2`);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setEvents(data);
        } else if (!cancelled) {
          setEvents([]);
          setError("Couldn't load events.");
        }
      } catch {
        if (!cancelled) {
          setEvents([]);
          setError("Couldn't load events.");
        }
      }
    };

    const fetchEventTypes = async () => {
      try {
        const res = await fetch(`/api/schedule/eventTypes`);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setEventTypes(data);
        } else if (!cancelled) {
          setEventTypes([]);
        }
      } catch {
        if (!cancelled) setEventTypes([]);
      }
    };

    Promise.all([fetchDayCache(), fetchEvents(), fetchEventTypes()]).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [month, refreshHelper]);

  const getDaysInMonth = (year, m) => {
    if (typeof year !== "number" || typeof m !== "number") return 0;
    return new Date(year, m + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (year, m) => {
    if (typeof year !== "number" || typeof m !== "number") return 0;
    return new Date(year, m, 1).getDay();
  };

  // Events (name + type color) that cover a given day.
  const getEventsForDay = (day, m, year) => {
    if (typeof year !== "number" || typeof m !== "number" || typeof day !== "number") return [];
    const current = new Date(year, m, day);
    const isSameOrBetween = (date, start, end) => {
      if (!date || !start || !end) return false;
      if (
        typeof date.getFullYear !== "function" ||
        typeof start.getFullYear !== "function" ||
        typeof end.getFullYear !== "function"
      )
        return false;
      const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      const s = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      const e = new Date(end.getFullYear(), end.getMonth(), end.getDate());
      return d >= s && d <= e;
    };
    return events
      .filter((ev) => {
        if (!ev.startDate || !ev.endDate) return false;
        return isSameOrBetween(current, new Date(ev.startDate), new Date(ev.endDate));
      })
      .map((ev) => {
        const type = eventTypes.find((et) => et.name === ev.eventType);
        return { name: ev.title || ev.eventType || "Event", color: type?.color || UNTYPED_EVENT_COLOR };
      });
  };

  // 6 rows x 7 days, including the tail of last month and the head of next month.
  const renderCalendarDays = () => {
    if (!month || typeof month.getFullYear !== "function" || typeof month.getMonth !== "function") return [];
    const year = month.getFullYear();
    const monthIndex = month.getMonth();

    const daysInMonth = getDaysInMonth(year, monthIndex);
    const daysFromPrevMonth = getFirstDayOfMonth(year, monthIndex);
    const prevMonthDays = getDaysInMonth(year, monthIndex - 1);
    const daysFromNextMonth = 42 - daysInMonth - daysFromPrevMonth;

    const days = [];

    for (let i = 0; i < daysFromPrevMonth; i++) {
      const day = prevMonthDays - daysFromPrevMonth + i + 1;
      const prevMonth = monthIndex === 0 ? 11 : monthIndex - 1;
      const prevYear = monthIndex === 0 ? year - 1 : year;
      days.push({
        day,
        month: monthIndex - 1,
        year,
        isCurrentMonth: false,
        dayType: dayCache[`${prevYear}-${prevMonth + 1}-${day}`] || undefined,
        dayEvents: getEventsForDay(day, prevMonth, prevYear),
      });
    }

    for (let i = 1; i <= daysInMonth; i++) {
      days.push({
        day: i,
        month: monthIndex,
        year,
        isCurrentMonth: true,
        dayType: dayCache[`${year}-${monthIndex + 1}-${i}`] || undefined,
        dayEvents: getEventsForDay(i, monthIndex, year),
      });
    }

    for (let i = 1; i <= daysFromNextMonth; i++) {
      const nextMonth = monthIndex === 11 ? 0 : monthIndex + 1;
      const nextYear = monthIndex === 11 ? year + 1 : year;
      days.push({
        day: i,
        month: monthIndex + 1,
        year,
        isCurrentMonth: false,
        dayType: dayCache[`${nextYear}-${nextMonth + 1}-${i}`] || undefined,
        dayEvents: getEventsForDay(i, nextMonth, nextYear),
      });
    }

    return days;
  };

  // Left click: set the start date; if it's after the end date, swap them.
  const handleDateClick = (day, m, year) => {
    if (typeof year !== "number" || typeof m !== "number" || typeof day !== "number") return;
    const newDate = new Date(year, m, day);
    if (selectedEndDate && newDate > selectedEndDate) {
      setSelectedDate(selectedEndDate);
      setSelectedEndDate(newDate);
      return;
    }
    setSelectedDate(newDate);
  };

  // Right click: set the end date; if it's before the start date, swap them.
  const handleRightClick = (day, m, year) => {
    if (typeof year !== "number" || typeof m !== "number" || typeof day !== "number") return;
    const newEndDate = new Date(year, m, day);
    if (selectedDate && newEndDate < selectedDate) {
      setSelectedEndDate(selectedDate);
      setSelectedDate(newEndDate);
      return;
    }
    setSelectedEndDate(new Date(year, m, day));
  };

  const isMonthValid =
    month && typeof month.toLocaleString === "function" && typeof month.getFullYear === "function";

  const goMonth = (delta) => {
    if (!isMonthValid) return;
    setMonth((prevMonth) => {
      if (!prevMonth || typeof prevMonth.getFullYear !== "function" || typeof prevMonth.getMonth !== "function")
        return prevMonth;
      return new Date(prevMonth.getFullYear(), prevMonth.getMonth() + delta, 1);
    });
  };

  const days = renderCalendarDays();

  return (
    <section className="card min-w-0 flex-[999_1_640px] gap-[18px] p-[26px]">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => goMonth(-1)}
          className="h-[42px] w-[42px] rounded-[11px] border border-line bg-white text-royal hover:bg-soft"
        >
          <i className="bi bi-chevron-left" />
        </button>
        <h2 className="m-0 min-w-[210px] text-center text-[1.5rem] font-bold text-navy" aria-live="polite">
          {isMonthValid ? month.toLocaleString("default", { month: "long", year: "numeric" }) : "Loading..."}
        </h2>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => goMonth(1)}
          className="h-[42px] w-[42px] rounded-[11px] border border-line bg-white text-royal hover:bg-soft"
        >
          <i className="bi bi-chevron-right" />
        </button>
        {loading && <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-royal/25 border-t-royal" aria-label="Loading" />}
        <span className="flex-grow" />
        <span className="text-[.8rem] text-muted">
          <i className="bi bi-mouse2" aria-hidden="true" /> <b>Left click</b> start · <b>Right click</b> end
        </span>
      </div>

      <div className="flex flex-wrap gap-4 text-[.78rem] font-semibold">
        {Object.values(DAY_TYPES).map((t) => (
          <span key={t.label} className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded" style={{ background: t.bg, border: `1px solid ${t.bd}` }} />
            {t.label}
          </span>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-line bg-red-wash px-4 py-2.5 text-[.85rem] text-red-dark" role="alert">
          <i className="bi bi-exclamation-octagon-fill" aria-hidden="true" /> {error}
        </div>
      )}

      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((w) => (
          <span key={w} className="py-1 text-center text-[.75rem] font-bold text-muted">
            {w}
          </span>
        ))}
        {days.map((day, index) => (
          <DayCell
            key={index}
            day={day.day}
            month={day.month}
            year={day.year}
            isCurrentMonth={day.isCurrentMonth}
            dayType={day.dayType}
            selectedDate={selectedDate}
            selectedEndDate={selectedEndDate}
            dayEvents={day.dayEvents}
            onClick={() => handleDateClick(day.day, day.month, day.year)}
            onRightClick={() => handleRightClick(day.day, day.month, day.year)}
          />
        ))}
      </div>
    </section>
  );
}
