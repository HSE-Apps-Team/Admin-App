import React, { useEffect, useState } from "react";

import ScheduleLayout from "@/src/components/layout/ScheduleLayout";
import { LoadingState } from "@/src/components/ui/States";
import { useToast } from "@/src/components/ui/Toast";
import CalendarView from "@/src/components/schedule/calendar/CalendarView";
import ImageManager from "@/src/components/schedule/calendar/ImageManager";
import { responseMessage } from "@/src/lib/schedule/labels";

// Calendar: month calendar, events, event types, Day Calculator, Break Clock and images.
// Break Clock requests (unchanged):
//   GET  /api/schedule/break
//   POST /api/schedule/break  { Start_Date, End_Date, title }
// The page also still calls GET /api/schedule/calendar on load, as before.

function BreakClock({ breakName, setBreakName, startDate, setStartDate, endDate, setEndDate, onSave, saving, loadError }) {
  return (
    <section className="card gap-3.5 bg-navy p-6 text-white">
      <div className="flex items-center gap-3">
        <span className="flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-white/[.12] text-[1.15rem] text-[#FF8A9A]">
          <i className="bi bi-hourglass-split" aria-hidden="true" />
        </span>
        <h2 className="m-0 text-[1.15rem] font-bold">Break Clock</h2>
      </div>
      {loadError && (
        <span className="rounded-lg bg-white/10 px-3 py-2 text-[.82rem] text-[#FFC2CB]" role="alert">
          <i className="bi bi-exclamation-octagon-fill" aria-hidden="true" /> {loadError}
        </span>
      )}
      <label className="lbl text-field" htmlFor="breakName">
        Break Name
        <input
          id="breakName"
          type="text"
          className="fld"
          placeholder="Break Name"
          value={breakName || ""}
          onChange={(e) => setBreakName(e.target.value)}
        />
      </label>
      <label className="lbl text-field" htmlFor="startDate">
        Start Date
        <input
          id="startDate"
          type="datetime-local"
          className="fld"
          value={startDate || ""}
          onChange={(e) => setStartDate(e.target.value)}
        />
      </label>
      <label className="lbl text-field" htmlFor="endDate">
        End Date
        <input
          id="endDate"
          type="datetime-local"
          className="fld"
          value={endDate || ""}
          onChange={(e) => setEndDate(e.target.value)}
        />
      </label>
      <button type="button" onClick={onSave} disabled={saving} className="btn-danger rounded-[10px] p-3 text-[.92rem]">
        {saving ? "Saving…" : "Save"}
      </button>
    </section>
  );
}

export default function CalendarEditor() {
  const toast = useToast();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [breakName, setBreakName] = useState("");
  const [breakError, setBreakError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Kept from the old page. The response (the image list) isn't used here.
        const responseCalendar = await fetch("/api/schedule/calendar", { method: "GET" });
        if (!responseCalendar.ok) {
          console.error("Failed to fetch calendar data:", responseCalendar.status);
        }

        const responseClock = await fetch("/api/schedule/break", { method: "GET" });
        if (responseClock.ok) {
          const dataClock = await responseClock.json();
          if (dataClock.Start_Date) {
            setStartDate(dataClock.Start_Date);
          } else {
            console.error("Start Date is undefined or null");
          }
          setEndDate(dataClock.End_Date);
          setBreakName(dataClock.title);
        } else {
          setBreakError(`Couldn't load the Break Clock. ${await responseMessage(responseClock)}`);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
        setBreakError("Couldn't load the Break Clock.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleSubmitClock = async (e) => {
    e.preventDefault();
    const body = JSON.stringify({
      Start_Date: startDate,
      End_Date: endDate,
      title: breakName,
    });

    setSaving(true);
    try {
      const response = await fetch("/api/schedule/break", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: body,
      });

      if (response.ok) {
        toast.success("Break Clock updated successfully!");
      } else {
        const errorData = await response.json().catch(() => ({}));
        toast.error("Failed to update Break Clock: " + (errorData.message || `status ${response.status}`));
      }
    } catch {
      toast.error("Failed to update Break Clock. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScheduleLayout tab="calendar" title="Calendar">
      {loading ? (
        <div className="card">
          <LoadingState label="Loading the calendar…" />
        </div>
      ) : (
        <>
          <CalendarView
            breakClock={
              <BreakClock
                breakName={breakName}
                setBreakName={setBreakName}
                startDate={startDate}
                setStartDate={setStartDate}
                endDate={endDate}
                setEndDate={setEndDate}
                onSave={handleSubmitClock}
                saving={saving}
                loadError={breakError}
              />
            }
          />
          <ImageManager />
        </>
      )}
    </ScheduleLayout>
  );
}
