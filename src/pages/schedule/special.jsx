import React, { useCallback, useEffect, useState } from "react";

import ScheduleLayout from "@/src/components/layout/ScheduleLayout";
import { EmptyState, ErrorState, LoadingState } from "@/src/components/ui/States";
import { useToast } from "@/src/components/ui/Toast";
import { useConfirm } from "@/src/components/ui/Confirm";
import { responseMessage } from "@/src/lib/schedule/labels";

// Special Schedules: custom schedules for assemblies, delays and so on.
//   Load:   GET    /api/schedule/special
//   Create: POST   /api/schedule/special  body = the whole schedule (no _id)
//   Update: PATCH  /api/schedule/special  body = the whole schedule
//   Delete: DELETE /api/schedule/special  body = { _id }
//
// The edit handlers below are carried over from the old page unchanged, including
// how they update state, so the saved documents keep exactly the same shape.

const BLANK_SCHEDULE = () => ({
  Name: "Schedule Name",
  SpecialType: "Special Type",
  data: [],
});

function TimeInputs({ start, end, label, onChange }) {
  return (
    <>
      <input
        type="text"
        className="fld"
        id="startTime"
        value={start ?? ""}
        aria-label={`${label} start time`}
        onChange={onChange}
      />
      <input
        type="text"
        className="fld"
        id="endTime"
        value={end ?? ""}
        aria-label={`${label} end time`}
        onChange={onChange}
      />
    </>
  );
}

export default function SpecialSchedules() {
  const toast = useToast();
  const confirm = useConfirm();
  const [schedules, setSchedules] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedSchedule, setSelectedSchedule] = useState(BLANK_SCHEDULE());
  // const lunchTypes = ["A", "B", "C", "D"]; // commented out for 4 to 3 lunch switch
  const lunchTypes = ["B", "C", "D"];

  const load = useCallback(() => {
    setLoadError("");
    setSchedules(null);
    fetch("/api/schedule/special")
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed with status ${res.status}`);
        return res.json();
      })
      .then((data) => setSchedules(data))
      .catch((err) => setLoadError(`Couldn't load special schedules. ${err.message}`));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Adds a new period to the selected schedule. */
  const handleAddPeriod = () => {
    setSelectedSchedule((prev) => ({
      ...prev,
      data: [...prev.data, { periodName: "Period Name", startTime: "8:30 AM", endTime: "1:30 PM" }],
    }));
  };

  /** Updates Name or SpecialType (the input id is the field name). */
  const handleTitleChange = (e) => {
    setSelectedSchedule((prev) => ({
      ...prev,
      [e.target.id]: e.target.value,
    }));
  };

  /**
   * Updates a period field. Handles the lunch and passing checkboxes separately.
   * Carried over unchanged from the old page (see the parity checklist).
   */
  const handlePeriodChange = (e, index) => {
    if (e.target.id == "isLunchPeriod") {
      if (e.target.checked) {
        setSelectedSchedule((prev) => {
          const newSchedule = { ...prev };
          newSchedule.data[index].lunchPeriods = {
            // A: { // commented out for 4 to 3 lunch switch
            //   startTime: "8:30 AM",
            //   endTime: "1:30 PM",
            // },
            B: {
              startTime: "8:30 AM",
              endTime: "1:30 PM",
            },
          };
          return newSchedule;
        });
      } else {
        setSelectedSchedule((prev) => {
          const newSchedule = { ...prev };
          newSchedule.data[index].lunchPeriods = null;
          return newSchedule;
        });
      }
    }
    if (e.target.id == "isPassing") {
      setSelectedSchedule((prev) => {
        const newSchedule = { ...prev };
        newSchedule.data[index][e.target.id] = e.target.checked;
        newSchedule.data[index].periodName = "Passing Period";
        return newSchedule;
      });
      return;
    }
    // Note: e.target is captured here, matching the old code.
    const { id, value } = e.target;
    setSelectedSchedule((prev) => {
      const newSchedule = { ...prev };
      newSchedule.data[index][id] = value;
      return newSchedule;
    });
  };

  /** Updates one lunch's startTime / endTime. */
  const handleLunchChange = (e, index, lunchType) => {
    const { id, value } = e.target;
    setSelectedSchedule((prev) => {
      const newSchedule = { ...prev };
      newSchedule.data[index].lunchPeriods[lunchType][id] = value;
      return newSchedule;
    });
  };

  /** Turns the D lunch bag pickup on (with default times) or off. */
  const handleBagPickupToggle = (index, checked) => {
    setSelectedSchedule((prev) => {
      const newSchedule = { ...prev };
      if (checked) {
        newSchedule.data[index].lunchPeriods.D.bagPickup = {
          startTime: "1:23 PM",
          endTime: "1:26 PM",
        };
      } else {
        delete newSchedule.data[index].lunchPeriods.D.bagPickup;
      }
      return newSchedule;
    });
  };

  const handleBagPickupChange = (e, index) => {
    const { id, value } = e.target;
    setSelectedSchedule((prev) => {
      const newSchedule = { ...prev };
      newSchedule.data[index].lunchPeriods.D.bagPickup[id] = value;
      return newSchedule;
    });
  };

  /** Turns the B lunch bag drop off on (with default times) or off. */
  const handleBagDropOffToggle = (index, checked) => {
    setSelectedSchedule((prev) => {
      const newSchedule = { ...prev };
      if (checked) {
        newSchedule.data[index].lunchPeriods.B.bagDropOff = {
          startTime: "11:50 AM",
          endTime: "11:53 AM",
        };
      } else {
        delete newSchedule.data[index].lunchPeriods.B.bagDropOff;
      }
      return newSchedule;
    });
  };

  const handleBagDropOffChange = (e, index) => {
    const { id, value } = e.target;
    setSelectedSchedule((prev) => {
      const newSchedule = { ...prev };
      newSchedule.data[index].lunchPeriods.B.bagDropOff[id] = value;
      return newSchedule;
    });
  };

  /** Adds the next lunch (B, then C, then D) to a lunch period. */
  const handleAddLunchType = (index) => {
    setSelectedSchedule((prev) => ({
      ...prev,
      data: [
        ...[...prev.data].slice(0, index),
        {
          ...prev.data[index],
          lunchPeriods: {
            ...prev.data[index].lunchPeriods,
            [lunchTypes[Object.keys(prev.data[index].lunchPeriods).length]]: {
              startTime: "8:30 AM",
              endTime: "1:30 PM",
            },
          },
        },
        ...[...prev.data].slice(index + 1),
      ],
    }));
  };

  /** PATCH an existing schedule, or POST a new one. */
  const handleSave = () => {
    if (schedules.map((schedule) => schedule._id).includes(selectedSchedule._id)) {
      setSaving(true);
      fetch("/api/schedule/special", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(selectedSchedule),
      })
        .then(async (res) => {
          if (res.status == 200) {
            toast.success("Schedule Successfully Saved!");
          } else {
            toast.error(`Couldn't save the schedule. ${await responseMessage(res)}`);
          }
        })
        .catch(() => toast.error("Couldn't save the schedule. Check your connection and try again."))
        .finally(() => setSaving(false));

      setSchedules((prev) => {
        const newSchedules = [...prev];
        newSchedules[newSchedules.findIndex((schedule) => schedule._id == selectedSchedule._id)] = selectedSchedule;
        return newSchedules;
      });
    } else {
      setSaving(true);
      fetch("/api/schedule/special", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(selectedSchedule),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data._id) {
            toast.success("Schedule Successfully Saved!");
            setSchedules((prev) => [...prev, { ...selectedSchedule, _id: data._id }]);
            // Same as the old page: the editor keeps the unsaved copy (no _id), so a
            // second Save here POSTs again. Reported as a suspected bug, not changed.
          } else {
            toast.error(`Couldn't save the schedule. ${data?.message || ""}`.trim());
          }
        })
        .catch(() => toast.error("Couldn't save the schedule. Check your connection and try again."))
        .finally(() => setSaving(false));
    }
  };

  /** Switch to a schedule from the list, or to a blank new one (id = null). */
  const handleSwitchSelected = (id) => {
    if (!id) {
      return setSelectedSchedule(BLANK_SCHEDULE());
    }
    setSelectedSchedule(schedules.find((schedule) => schedule._id == id));
  };

  /** DELETE /api/schedule/special { _id }, after a confirmation. */
  const handleDelete = async (id) => {
    const schedule = schedules.find((s) => s._id == id);
    const ok = await confirm({
      title: "Delete this special schedule?",
      message: (
        <>
          <b>{schedule?.Name}</b> will be removed from the Schedule App. Calendar events that use it will no longer
          have a special schedule. This can&apos;t be undone.
        </>
      ),
      confirmLabel: "Delete schedule",
      danger: true,
    });
    if (!ok) return;

    try {
      const res = await fetch("/api/schedule/special", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ _id: id }),
      });
      if (!res.ok) {
        toast.error(`Couldn't delete the schedule. ${await responseMessage(res)}`);
        return;
      }
      setSchedules((prev) => {
        const newSchedules = [...prev];
        newSchedules.splice(
          newSchedules.findIndex((schedule) => schedule._id == id),
          1
        );
        return newSchedules;
      });
      setSelectedSchedule(BLANK_SCHEDULE());
      toast.success("Schedule deleted.");
    } catch {
      toast.error("Couldn't delete the schedule. Check your connection and try again.");
    }
  };

  const isNew = !selectedSchedule._id;

  return (
    <ScheduleLayout tab="special" title="Special Schedules">
      {loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          {/* Schedule list */}
          <aside className="card flex-[1_1_300px] gap-1.5 p-4">
            <div className="flex items-center justify-between px-1.5 pb-2.5 pt-1">
              <h2 className="m-0 text-[1.15rem] font-bold text-navy">Special schedules</h2>
              <span className="text-[.8rem] text-muted">{schedules ? schedules.length : ""}</span>
            </div>
            <button
              type="button"
              onClick={() => handleSwitchSelected(null)}
              className="btn-danger mb-1.5 py-[11px] text-[.9rem]"
            >
              <i className="bi bi-plus-lg" aria-hidden="true" /> New schedule
            </button>
            {!schedules ? (
              <LoadingState label="Loading schedules…" />
            ) : schedules.length === 0 ? (
              <EmptyState icon="bi-stars" title="No special schedules yet" message="Use New schedule to make one." />
            ) : (
              schedules.map((schedule) => {
                const active = schedule._id == selectedSchedule._id;
                return (
                  <button
                    type="button"
                    key={schedule._id}
                    onClick={() => handleSwitchSelected(schedule._id)}
                    aria-current={active ? "true" : undefined}
                    className={`flex flex-col gap-0.5 rounded-[10px] px-3.5 py-3 text-left text-ink ${
                      active ? "bg-tint" : "bg-white hover:bg-soft"
                    }`}
                  >
                    <b className={`text-[.92rem] ${active ? "text-royal" : "text-ink"}`}>{schedule.Name}</b>
                    <span className="text-[.78rem] text-muted">
                      {schedule.SpecialType} · {schedule.data?.length || 0} periods
                    </span>
                  </button>
                );
              })
            )}
          </aside>

          {/* Editor */}
          <section className="card min-w-0 flex-[999_1_640px] gap-[18px] p-6">
            <div className="flex flex-wrap items-end gap-3">
              <label className="lbl flex-[2_1_220px]">
                Schedule name
                <input
                  id="Name"
                  className="fld text-[1.05rem] font-semibold"
                  value={selectedSchedule.Name}
                  onChange={(e) => handleTitleChange(e)}
                />
              </label>
              <label className="lbl flex-[1_1_160px]">
                Special type
                <input
                  id="SpecialType"
                  className="fld"
                  value={selectedSchedule.SpecialType}
                  onChange={(e) => handleTitleChange(e)}
                />
              </label>
              {!isNew && (
                <button
                  type="button"
                  className="btn border border-red-line bg-red-wash px-3.5 py-2.5 text-red-dark hover:bg-red-tint"
                  onClick={() => handleDelete(selectedSchedule._id)}
                >
                  <i className="bi bi-trash3" aria-hidden="true" /> Delete schedule
                </button>
              )}
            </div>

            {selectedSchedule.data.length > 0 ? (
              <>
                <div className="grid grid-cols-[minmax(0,1.4fr)_110px_110px_minmax(0,1.3fr)] gap-2.5 px-1 text-[.74rem] font-bold text-muted">
                  <span>PERIOD</span>
                  <span>STARTS</span>
                  <span>ENDS</span>
                  <span>TYPE</span>
                </div>
                <div className="-mt-2.5 flex flex-col gap-2">
                  {selectedSchedule.data.map((period, periodIndex) => (
                    <div
                      key={periodIndex}
                      className={`flex flex-col gap-2 rounded-xl p-2.5 ${period.isPassing ? "bg-[#FBFBFC]" : "bg-soft"}`}
                    >
                      <div className="grid grid-cols-[minmax(0,1.4fr)_110px_110px_minmax(0,1.3fr)] items-center gap-2.5">
                        <input
                          className="fld"
                          value={period.periodName}
                          id="periodName"
                          aria-label="Period name"
                          onChange={(e) => handlePeriodChange(e, periodIndex)}
                        />
                        <TimeInputs
                          label={period.periodName}
                          start={period.startTime}
                          end={period.endTime}
                          onChange={(e) => handlePeriodChange(e, periodIndex)}
                        />
                        <div className="flex flex-wrap gap-3">
                          <label className={`tg ${period.lunchPeriods ? "cursor-not-allowed opacity-40" : ""}`}>
                            <input
                              disabled={!!period.lunchPeriods}
                              checked={!!period.isPassing}
                              type="checkbox"
                              id="isPassing"
                              onChange={(e) => handlePeriodChange(e, periodIndex)}
                            />
                            Passing period
                          </label>
                          <label className={`tg ${period.isPassing ? "cursor-not-allowed opacity-40" : ""}`}>
                            <input
                              disabled={!!period.isPassing}
                              // Old page set value={period.lunchPeriods}; the handler stores e.target.value
                              // as isLunchPeriod, so keep it identical.
                              value={period.lunchPeriods}
                              checked={!!period.lunchPeriods}
                              type="checkbox"
                              id="isLunchPeriod"
                              onChange={(e) => handlePeriodChange(e, periodIndex)}
                            />
                            Lunch period
                          </label>
                        </div>
                      </div>

                      {period.lunchPeriods && (
                        <div className="ml-5 flex flex-col gap-2.5 rounded-[10px] border border-line bg-white p-3">
                          {Object.keys(period.lunchPeriods).map((lunchType) => {
                            const lunch = period.lunchPeriods[lunchType];
                            const bag =
                              lunchType === "B"
                                ? { on: !!lunch.bagDropOff, data: lunch.bagDropOff, label: "Bag Drop off", short: "Drop off" }
                                : lunchType === "D"
                                ? { on: !!lunch.bagPickup, data: lunch.bagPickup, label: "Bag Pickup", short: "Pickup" }
                                : null;
                            return (
                              <div key={lunchType} className="flex flex-col gap-1.5">
                                <div className="grid grid-cols-[90px_110px_110px_minmax(0,1fr)] items-center gap-2.5">
                                  <b className="text-[.86rem] text-royal">{lunchType} Lunch</b>
                                  <TimeInputs
                                    label={`${lunchType} Lunch`}
                                    start={lunch.startTime}
                                    end={lunch.endTime}
                                    onChange={(e) => handleLunchChange(e, periodIndex, lunchType)}
                                  />
                                  {bag && (
                                    <label className="tg">
                                      <input
                                        type="checkbox"
                                        checked={bag.on}
                                        onChange={(e) =>
                                          lunchType === "B"
                                            ? handleBagDropOffToggle(periodIndex, e.target.checked)
                                            : handleBagPickupToggle(periodIndex, e.target.checked)
                                        }
                                      />
                                      {bag.label}
                                    </label>
                                  )}
                                </div>
                                {bag?.on && (
                                  <div className="grid grid-cols-[90px_110px_110px_minmax(0,1fr)] items-center gap-2.5 pl-4">
                                    <span className="text-[.8rem] font-semibold text-amber">
                                      <i className="bi bi-bag" aria-hidden="true" /> {bag.short}
                                    </span>
                                    <TimeInputs
                                      label={`${lunchType} Lunch ${bag.label}`}
                                      start={bag.data.startTime}
                                      end={bag.data.endTime}
                                      onChange={(e) =>
                                        lunchType === "B"
                                          ? handleBagDropOffChange(e, periodIndex)
                                          : handleBagPickupChange(e, periodIndex)
                                      }
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                          {Object.keys(period.lunchPeriods).length < lunchTypes.length && (
                            <button
                              type="button"
                              onClick={() => handleAddLunchType(periodIndex)}
                              className="btn-secondary self-start px-3 py-1.5 text-[.8rem]"
                            >
                              <i className="bi bi-plus-lg" aria-hidden="true" /> Add{" "}
                              {lunchTypes[Object.keys(period.lunchPeriods).length]} lunch
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <EmptyState icon="bi-list-ol" title="No periods yet" message="Use Add period to build this schedule." />
            )}

            <button
              type="button"
              onClick={handleAddPeriod}
              className="rounded-xl border-2 border-dashed border-drop-line bg-drop-bg p-3 text-[.9rem] font-semibold text-royal hover:bg-tint"
            >
              <i className="bi bi-plus-lg" aria-hidden="true" /> Add period
            </button>

            <div className="flex flex-wrap items-center gap-3 border-t border-divider pt-4">
              <span className="flex-grow text-[.85rem] text-muted">
                {isNew
                  ? "This is a new schedule. Saving adds it to the Schedule App."
                  : "Saving updates this schedule in the Schedule App right away."}
              </span>
              <button
                type="button"
                className="btn-primary px-6 py-[11px] text-[.9rem]"
                onClick={handleSave}
                disabled={!schedules || saving}
              >
                {saving ? "Saving…" : "Save schedule"}
              </button>
            </div>
          </section>
        </div>
      )}
    </ScheduleLayout>
  );
}
