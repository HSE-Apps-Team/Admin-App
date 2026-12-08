import React, { useEffect, useState } from "react";

import SectionHeader from "@/src/components/ui/SectionHeader";
import { useToast } from "@/src/components/ui/Toast";

// Labels every day in the selected range and saves it to the day cache in one click:
//   weekends -> Weekend, off-day events -> OffDay, special-schedule events -> Special,
//   other weekdays alternate Blue / Gray starting from the chosen type.
// Requests (unchanged):
//   GET  /api/schedule/events2?selectedDate=…&selectedEndDate=…
//   POST /api/schedule/dayCache  { ranges: [{ startDate, endDate, dayType }] }

export default function DayCalculator({ selectedDate, selectedEndDate, refresh }) {
  const toast = useToast();
  const [dates, setDates] = useState([]);
  const [startType, setStartType] = useState("Blue");
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [events, setEvents] = useState([]);

  // Fetch the range's events (to find off days and special days) whenever the selection changes.
  useEffect(() => {
    const fetchDates = async () => {
      setLoading(true);
      setSaved(false);
      if (!selectedDate || !selectedEndDate) {
        setDates([]);
        setEvents([]);
        setLoading(false);
        return;
      }
      // Always generate the full range
      const start = new Date(selectedDate);
      const end = new Date(selectedEndDate);
      let allDates = [];
      let d = new Date(start);
      while (d <= end) {
        allDates.push(new Date(d));
        d.setDate(d.getDate() + 1);
      }
      setDates(allDates);
      try {
        const params = new URLSearchParams({
          selectedDate,
          selectedEndDate,
        });
        const res = await fetch(`/api/schedule/events2?${params}`);
        const eventsData = await res.json();
        setEvents(eventsData);
      } catch {
        setEvents([]);
        toast.error("Couldn't load events for the Day Calculator.");
      }
      setLoading(false);
    };
    fetchDates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, selectedEndDate]);

  // Calculate Blue/Gray for weekdays and save right away.
  const calculateDays = async () => {
    let type = startType;
    const result = dates.map((date) => {
      const dayOfWeek = date.getDay();
      const dateStr = date.toISOString().slice(0, 10);
      const eventForDay = events.find((ev) => {
        const evStart = new Date(ev.startDate);
        const evEnd = new Date(ev.endDate);
        return date >= evStart && date <= evEnd;
      });
      let dayType = "";
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        dayType = "Weekend";
      } else if (eventForDay && (eventForDay.offDay === true || eventForDay.isOffDay === true)) {
        dayType = "OffDay";
      } else if (eventForDay && eventForDay.specialSchedule !== false) {
        dayType = "Special";
      } else if (dayOfWeek >= 1 && dayOfWeek <= 5) {
        dayType = type;
        type = type === "Blue" ? "Gray" : "Blue";
      } else {
        dayType = "Special";
      }
      return { date: dateStr, dayType };
    });

    setLoading(true);
    // Group consecutive days with the same type into ranges.
    let start = null,
      end = null,
      currentType = null;
    const ranges = [];
    for (let i = 0; i < result.length; i++) {
      const { date, dayType } = result[i];
      if (currentType === null) {
        start = date;
        end = date;
        currentType = dayType;
      } else if (dayType === currentType) {
        end = date;
      } else {
        ranges.push({ startDate: start, endDate: result[i - 1].date, dayType: currentType });
        start = date;
        end = date;
        currentType = dayType;
      }
    }
    if (start && end && currentType) {
      ranges.push({ startDate: start, endDate: end, dayType: currentType });
    }
    let ok = false;
    try {
      const res = await fetch("/api/schedule/dayCache", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ranges }),
      });
      ok = res.ok;
      if (!res.ok) toast.error(`Couldn't save the days (status ${res.status}).`);
    } catch {
      toast.error("Couldn't save the days. Check your connection and try again.");
    }
    setLoading(false);
    setSaved(ok);
    refresh(); // Trigger parent refresh
  };

  const option = (value, label) => {
    const on = startType === value;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={on}
        onClick={() => setStartType(value)}
        className={`rounded-lg p-2.5 text-[.92rem] ${on ? "bg-royal font-bold text-white" : "bg-transparent font-semibold text-slate"}`}
      >
        {label}
      </button>
    );
  };

  return (
    <section className="card gap-4 p-6">
      <SectionHeader icon="bi-magic" tone="red" size="md" title="Day Calculator" />
      <span className="text-[.84rem] text-muted">Pick which day the first school day in your selection should be.</span>
      <div className="flex flex-col gap-1.5">
        <span className="lbl" id="start-day-label">
          Start Day
        </span>
        <div
          role="radiogroup"
          aria-labelledby="start-day-label"
          className="grid grid-cols-2 gap-1 rounded-[11px] bg-seg p-1"
        >
          {option("Blue", "Blue Day")}
          {option("Gray", "Gray Day")}
        </div>
      </div>
      <button
        type="button"
        onClick={calculateDays}
        disabled={loading || !dates.length}
        className="btn-danger rounded-[10px] p-3 text-[.92rem]"
      >
        {loading ? "Working…" : "Calculate and Save Days"}
      </button>
      {saved && !loading && (
        <span className="text-[.82rem] font-semibold text-green">
          <i className="bi bi-check-circle-fill" aria-hidden="true" /> Saved!
        </span>
      )}
    </section>
  );
}
