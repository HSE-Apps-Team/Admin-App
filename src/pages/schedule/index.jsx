import React, { useCallback, useEffect, useMemo, useState } from "react";

import ScheduleLayout from "@/src/components/layout/ScheduleLayout";
import { ErrorState, LoadingState, EmptyState } from "@/src/components/ui/States";
import { useToast } from "@/src/components/ui/Toast";
import { scheduleTypeLabel } from "@/src/lib/schedule/labels";

// Bell Schedules: the two everyday schedules ("Royal" shown as Blue Day, and Gray).
// Period names are fixed; only start and end times are editable (free text).
//   Load: GET /api/schedule
//   Save: PUT /api/schedule with the whole array from GET, edited in place.

const clone = (v) => JSON.parse(JSON.stringify(v));

// Count the time fields that differ from the last loaded/saved copy.
function countChanges(current, original) {
  if (!current || !original) return 0;
  let n = 0;
  const cmp = (a, b) => {
    if ((a?.startTime ?? "") !== (b?.startTime ?? "")) n++;
    if ((a?.endTime ?? "") !== (b?.endTime ?? "")) n++;
  };
  current.forEach((s, i) => {
    (s.data || []).forEach((p, j) => {
      const op = original[i]?.data?.[j];
      cmp(p, op);
      if (p.lunchPeriods) {
        Object.keys(p.lunchPeriods).forEach((k) => {
          const l = p.lunchPeriods[k];
          const ol = op?.lunchPeriods?.[k];
          cmp(l, ol);
          if (k === "D" && l?.bagPickup) cmp(l.bagPickup, ol?.bagPickup);
        });
      }
    });
  });
  return n;
}

function TimeRow({ label, icon, labelClass = "", start, end, onChange, locked = false }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_120px_120px] items-center gap-2.5">
      <span className={`flex items-center gap-2 ${labelClass}`}>
        {locked && <i className="bi bi-lock-fill text-[.75rem] text-field" aria-hidden="true" />}
        {icon && <i className={`bi ${icon}`} aria-hidden="true" />}
        {label}
      </span>
      <input
        type="text"
        className="tm"
        id="startTime"
        value={start ?? ""}
        aria-label={`${label} start time`}
        onChange={onChange}
      />
      <input
        type="text"
        className="tm"
        id="endTime"
        value={end ?? ""}
        aria-label={`${label} end time`}
        onChange={onChange}
      />
    </div>
  );
}

export default function MainSchedule() {
  const toast = useToast();
  const [mainSchedules, setMainSchedules] = useState(null);
  const [original, setOriginal] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoadError("");
    setMainSchedules(null);
    fetch("/api/schedule")
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed with status ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setMainSchedules(data);
        setOriginal(clone(data));
      })
      .catch((err) => setLoadError(`Couldn't load the bell schedules. ${err.message}`));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const changes = useMemo(() => countChanges(mainSchedules, original), [mainSchedules, original]);

  // Saves both schedules; the body is the same array the GET returned, with edits.
  const handleSave = (e) => {
    e.preventDefault();
    setSaving(true);
    fetch("/api/schedule", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(mainSchedules),
    })
      .then((res) => {
        if (res.status == 200) {
          toast.success("Schedule Successfully Saved!");
          setOriginal(clone(mainSchedules));
        } else {
          toast.error(`Couldn't save the schedules (status ${res.status}).`);
        }
      })
      .catch(() => toast.error("Couldn't save the schedules. Check your connection and try again."))
      .finally(() => setSaving(false));
  };

  const handleDiscard = () => setMainSchedules(clone(original));

  // Edits a period's startTime / endTime (the input id is the field name).
  const onPeriodChange = (e, index, periodIndex) => {
    const { id, value } = e.target;
    setMainSchedules((prev) => {
      const next = clone(prev);
      next[index].data[periodIndex][id] = value;
      return next;
    });
  };

  // Edits one lunch's startTime / endTime.
  const onLunchPeriodChange = (e, index, periodIndex, lunchType) => {
    const { id, value } = e.target;
    setMainSchedules((prev) => {
      const next = clone(prev);
      next[index].data[periodIndex].lunchPeriods[lunchType][id] = value;
      return next;
    });
  };

  // Edits the D lunch bag pickup times (only shown when bagPickup exists).
  const onBagPickupChange = (e, index, periodIndex) => {
    const { id, value } = e.target;
    setMainSchedules((prev) => {
      const next = clone(prev);
      next[index].data[periodIndex].lunchPeriods.D.bagPickup[id] = value;
      return next;
    });
  };

  return (
    <ScheduleLayout tab="bell" title="Bell Schedules">
      <div className="-mb-2 -mt-1 flex flex-wrap items-center gap-4">
        <div className="flex-grow">
          <h2 className="m-0 text-[1.5rem] font-bold text-navy">Bell Schedules</h2>
          <span className="text-[.9rem] text-muted">
            The two everyday schedules. Period names are fixed, so you only change times.
          </span>
        </div>
      </div>

      {loadError ? (
        <ErrorState message={loadError} onRetry={load} />
      ) : !mainSchedules ? (
        <div className="card">
          <LoadingState label="Loading bell schedules…" />
        </div>
      ) : mainSchedules.length === 0 ? (
        <div className="card">
          <EmptyState icon="bi-bell" title="No bell schedules found" />
        </div>
      ) : (
        <>
          <div className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(480px,100%),1fr))]">
            {mainSchedules.map((schedule, index) => {
              const isBlue = schedule.Type === "Royal";
              return (
                <section key={schedule._id || schedule.Type} className="card overflow-hidden">
                  <div
                    className={`flex items-center gap-3 px-[22px] py-4 ${
                      isBlue ? "bg-royal text-white" : "bg-day-gray-bg text-ink"
                    }`}
                  >
                    <span
                      className={`h-3.5 w-3.5 rounded border-2 border-white ${isBlue ? "bg-day-blue-bg" : "bg-faint"}`}
                    />
                    <span className="flex-grow text-[1.2rem] font-bold">{scheduleTypeLabel(schedule.Type)}</span>
                    <span className="text-[.8rem] opacity-85">{schedule.data.length} periods</span>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_120px_120px] gap-x-2.5 px-[22px] pb-1 pt-3.5 text-[.74rem] font-bold text-muted">
                    <span>PERIOD</span>
                    <span className="text-center">STARTS</span>
                    <span className="text-center">ENDS</span>
                  </div>
                  <div className="flex flex-col px-[22px] pb-5">
                    {schedule.data.map((period, periodIndex) => (
                      <div key={periodIndex} className="flex flex-col gap-2 border-t border-divider py-2.5">
                        <TimeRow
                          locked
                          label={period.periodName}
                          labelClass="text-[.95rem] font-semibold"
                          start={period.startTime}
                          end={period.endTime}
                          onChange={(e) => onPeriodChange(e, index, periodIndex)}
                        />
                        {period.lunchPeriods && (
                          <div className="ml-[22px] flex flex-col gap-2 rounded-xl bg-soft px-3 py-2.5">
                            {Object.keys(period.lunchPeriods).map((lunchType) => (
                              <React.Fragment key={lunchType}>
                                <TimeRow
                                  label={`${lunchType} Lunch`}
                                  icon="bi-cup-hot"
                                  labelClass="text-[.86rem] font-semibold text-royal"
                                  start={period.lunchPeriods[lunchType].startTime}
                                  end={period.lunchPeriods[lunchType].endTime}
                                  onChange={(e) => onLunchPeriodChange(e, index, periodIndex, lunchType)}
                                />
                                {lunchType === "D" && period.lunchPeriods.D.bagPickup && (
                                  <TimeRow
                                    label="Bag Pickup (D)"
                                    icon="bi-bag"
                                    labelClass="text-[.86rem] font-semibold text-amber"
                                    start={period.lunchPeriods.D.bagPickup.startTime}
                                    end={period.lunchPeriods.D.bagPickup.endTime}
                                    onChange={(e) => onBagPickupChange(e, index, periodIndex)}
                                  />
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3.5 rounded-2xl bg-navy px-[22px] py-4 text-white shadow-pop">
            <i
              className={`bi ${changes ? "bi-exclamation-circle-fill text-[#FF8A9A]" : "bi-check-circle text-band-text"} text-[1.2rem]`}
              aria-hidden="true"
            />
            <span className="flex-grow text-[.92rem]">
              {changes ? (
                <>
                  <b>
                    {changes} {changes === 1 ? "time" : "times"} changed.
                  </b>{" "}
                  Saving updates both schedules in the Schedule App right away.
                </>
              ) : (
                "No unsaved changes. Saving updates both schedules in the Schedule App right away."
              )}
            </span>
            <button
              type="button"
              onClick={handleDiscard}
              disabled={!changes || saving}
              className="btn border border-white/40 bg-transparent px-[18px] py-[11px] text-[.9rem] text-white hover:bg-white/10"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="btn-danger px-[22px] py-[11px] text-[.9rem]"
            >
              {saving ? "Saving…" : "Save schedules"}
            </button>
          </div>
        </>
      )}
    </ScheduleLayout>
  );
}
