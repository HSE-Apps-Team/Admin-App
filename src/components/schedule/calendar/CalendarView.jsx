import React from "react";

import CalendarGrid from "./CalendarGrid";
import DayCalculator from "./DayCalculator";
import EventEditor from "./EventEditor";
import EventTypeEditor from "./EventTypeEditor";

// Parent for the calendar editor. Holds the shown month and the selected range.
// `refresh` flips refreshHelper between 0 and 1 so the children refetch and stay in sync.

const fmt = (d) => (d ? new Date(d).toLocaleDateString() : "");

export default function CalendarView({ breakClock }) {
  const today = new Date();
  const [month, setMonth] = React.useState(today);
  const [selectedDate, setSelectedDate] = React.useState(today);
  const [selectedEndDate, setSelectedEndDate] = React.useState(today);
  const [refreshHelper, setRefreshHelper] = React.useState(0);

  const refresh = () => setRefreshHelper((prev) => (prev === 0 ? 1 : 0));

  const isMultiDay = selectedEndDate && selectedEndDate !== selectedDate;

  return (
    <>
      <div className="flex flex-wrap items-start gap-7">
        <CalendarGrid
          month={month}
          setMonth={setMonth}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          selectedEndDate={selectedEndDate}
          setSelectedEndDate={setSelectedEndDate}
          refreshHelper={refreshHelper}
        />

        <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-5">
          <div className="flex flex-col gap-1.5 rounded-card bg-navy p-[22px] text-white" aria-live="polite">
            <span className="text-[.76rem] font-bold tracking-[.05em] text-field">SELECTED</span>
            <span className="text-[1.25rem] font-bold">
              {fmt(selectedDate)}
              {isMultiDay && (
                <>
                  {" "}
                  <i className="bi bi-arrow-right text-base" aria-label="to" /> {fmt(selectedEndDate)}
                </>
              )}
            </span>
          </div>
          <EventEditor
            selectedDate={selectedDate}
            selectedEndDate={selectedEndDate}
            setSelectedDate={setSelectedDate}
            setSelectedEndDate={setSelectedEndDate}
            refresh={refresh}
            refreshHelper={refreshHelper}
          />
        </aside>
      </div>

      <div className="grid items-start gap-7 [grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr))]">
        <DayCalculator selectedDate={selectedDate} selectedEndDate={selectedEndDate} refresh={refresh} />
        <EventTypeEditor refresh={refresh} />
        {breakClock}
      </div>
    </>
  );
}
