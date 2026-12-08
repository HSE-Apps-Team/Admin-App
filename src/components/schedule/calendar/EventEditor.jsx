import React, { useEffect, useState } from "react";

import { useToast } from "@/src/components/ui/Toast";
import { useConfirm } from "@/src/components/ui/Confirm";
import { EmptyState, ErrorState, LoadingState } from "@/src/components/ui/States";
import { getContrastYIQ } from "./dayStyles";

// Events for the selected date range, plus the create / edit form.
// Requests (unchanged from the old EventEditor):
//   GET    /api/schedule/events2?selectedDate={…}&selectedEndDate={…}
//   GET    /api/schedule/special          (special schedule dropdown)
//   GET    /api/schedule/eventTypes       (event type dropdown and colors)
//   POST   /api/schedule/events2          { ...newEvent, startDate, endDate }
//   PUT    /api/schedule/events2          { ...editingEvent, id: editingEvent._id }
//   DELETE /api/schedule/events2          { id }

// Same date-only formatting the old inputs used.
const toInputDate = (d) => {
  if (!d) return "";
  return typeof d === "string" ? d.split("T")[0] : new Date(d).toISOString().split("T")[0];
};

const DEFAULT_TYPE_COLOR = "#2196f3";

export default function EventEditor({ selectedDate, selectedEndDate, setSelectedDate, setSelectedEndDate, refresh, refreshHelper }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    startDate: selectedDate,
    endDate: selectedEndDate || selectedDate,
    isOffDay: false,
    specialSchedule: null,
    eventType: "",
  });
  const [editingEvent, setEditingEvent] = useState(null);
  const [specialSchedules, setSpecialSchedules] = useState([]);
  const [eventTypes, setEventTypes] = useState([]);

  // Dropdown data, refetched on refresh.
  useEffect(() => {
    fetch("/api/schedule/special")
      .then((res) => res.json())
      .then((data) => setSpecialSchedules(data))
      .catch(() => setSpecialSchedules([]));
    fetch("/api/schedule/eventTypes")
      .then((res) => res.json())
      .then((data) => setEventTypes(data))
      .catch(() => setEventTypes([]));
  }, [refreshHelper]);

  // Events overlapping the selection.
  useEffect(() => {
    const fetchEvents = async () => {
      try {
        setLoading(true);
        setLoadError("");
        let url = "/api/schedule/events2";
        if (selectedDate) {
          url += `?selectedDate=${selectedDate}`;
          if (selectedEndDate) {
            url += `&selectedEndDate=${selectedEndDate}`;
          }
        }
        const response = await fetch(url);
        if (!response.ok) throw new Error("Failed to fetch events");
        const data = await response.json();
        setEvents(data);
      } catch (error) {
        console.error("Error fetching events:", error);
        setEvents([]);
        setLoadError("Couldn't load events for this range.");
      } finally {
        setLoading(false);
      }
    };
    fetchEvents();
  }, [selectedDate, selectedEndDate, refreshHelper]);

  // Follow the selection. Keep what's typed in the create form; reset it if it's empty.
  useEffect(() => {
    setNewEvent((prev) => {
      if (prev.title || prev.description || prev.isOffDay || prev.specialSchedule || prev.eventType) {
        return {
          ...prev,
          startDate: selectedDate,
          endDate: selectedEndDate || selectedDate,
        };
      }
      return {
        title: "",
        description: "",
        startDate: selectedDate,
        endDate: selectedEndDate || selectedDate,
        isOffDay: false,
        specialSchedule: null,
        eventType: "",
      };
    });
  }, [selectedDate, selectedEndDate]);

  // While editing, the event's dates follow the calendar selection too (as before).
  useEffect(() => {
    if (editingEvent) {
      setEditingEvent((prev) => ({
        ...prev,
        startDate: selectedDate,
        endDate: selectedEndDate || selectedDate,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, selectedEndDate]);

  const handleCreateEvent = async () => {
    if (!newEvent.eventType) {
      toast.error("Event type is required.");
      return;
    }
    setBusy(true);
    try {
      const eventToCreate = {
        ...newEvent,
        startDate: newEvent.startDate || selectedDate,
        endDate: newEvent.endDate || selectedEndDate || selectedDate,
      };
      const response = await fetch("/api/schedule/events2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(eventToCreate),
      });
      if (!response.ok) throw new Error("Failed to create event");
      const created = await response.json();
      setEvents([...events, { ...eventToCreate, _id: created._id }]);
      // Same reset as the old form (it has no description key).
      setNewEvent({
        title: "",
        startDate: selectedDate,
        endDate: selectedEndDate || selectedDate,
        isOffDay: false,
        specialSchedule: null,
        eventType: "",
      });
      toast.success("Event created.");
      refresh();
    } catch (error) {
      console.error("Error creating event:", error);
      toast.error("Couldn't create the event. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateEvent = async () => {
    if (!editingEvent) return;
    if (!editingEvent.eventType) {
      toast.error("Event type is required.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/schedule/events2", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...editingEvent, id: editingEvent._id }),
      });
      if (!response.ok) throw new Error("Failed to update event");
      setEvents(events.map((event) => (event._id === editingEvent._id ? editingEvent : event)));
      setEditingEvent(null);
      toast.success("Event saved.");
      refresh();
    } catch (error) {
      console.error("Error updating event:", error);
      toast.error("Couldn't save the event. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteEvent = async (event) => {
    const ok = await confirm({
      title: "Delete this event?",
      message: (
        <>
          <b>{event.title || "This event"}</b> will be removed from the calendar. Run the Day Calculator again if it
          changed any day types.
        </>
      ),
      confirmLabel: "Delete event",
      danger: true,
    });
    if (!ok) return;
    const eventId = event._id || event.id;
    try {
      const response = await fetch("/api/schedule/events2", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: eventId }),
      });
      if (!response.ok) throw new Error("Failed to delete event");
      setEvents(events.filter((e) => e._id !== eventId));
      if (editingEvent && editingEvent._id === eventId) {
        setEditingEvent(null);
      }
      toast.success("Event deleted.");
      refresh();
    } catch (error) {
      console.error("Error deleting event:", error);
      toast.error("Couldn't delete the event. Please try again.");
    }
  };

  // The event being edited is hidden from the list.
  const filteredEvents = editingEvent ? events.filter((event) => event._id !== editingEvent._id) : events;

  const form = editingEvent || newEvent;
  const setField = (field, value) => {
    if (editingEvent) setEditingEvent({ ...editingEvent, [field]: value });
    else setNewEvent({ ...newEvent, [field]: value });
  };
  const selectedType = eventTypes.find((et) => et.name === form.eventType);

  return (
    <section className="card gap-3.5 p-[22px]">
      <h2 className="m-0 text-[1.15rem] font-bold text-navy">Events</h2>

      {loading ? (
        <LoadingState label="Loading events…" className="py-4" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={refresh} />
      ) : filteredEvents.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          {filteredEvents.map((event) => {
            const eventTypeObj = eventTypes.find((et) => et.name === event.eventType);
            const typeColor = eventTypeObj?.color || DEFAULT_TYPE_COLOR;
            const tint = typeColor.startsWith("#") ? `${typeColor}1A` : "rgba(33,150,243,0.1)";
            const start = new Date(event.startDate).toLocaleDateString();
            const end = event.endDate && event.endDate !== event.startDate ? new Date(event.endDate).toLocaleDateString() : null;
            return (
              <div
                key={event._id || event.id}
                role="button"
                tabIndex={0}
                title="Select this event's dates"
                className="flex cursor-pointer flex-col gap-2 rounded-xl p-3.5 outline-none ring-royal/30 focus-visible:ring-2"
                style={{ background: tint, borderLeft: `4px solid ${typeColor}` }}
                onClick={() => {
                  setSelectedDate(event.startDate);
                  setSelectedEndDate(event.endDate || event.startDate);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedDate(event.startDate);
                    setSelectedEndDate(event.endDate || event.startDate);
                  }
                }}
              >
                <div className="flex items-center gap-2.5">
                  <b className="min-w-0 flex-grow break-words text-base">{event.title}</b>
                  <button
                    type="button"
                    aria-label={`Edit event ${event.title}`}
                    className="h-[34px] w-[34px] shrink-0 rounded-lg bg-white text-royal hover:bg-tint"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingEvent({
                        ...event,
                        endDate: event.endDate ? event.endDate : event.startDate,
                      });
                    }}
                  >
                    <i className="bi bi-pencil" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete event ${event.title}`}
                    className="h-[34px] w-[34px] shrink-0 rounded-lg bg-white text-red-dark hover:bg-red-tint"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteEvent(event);
                    }}
                  >
                    <i className="bi bi-trash3" />
                  </button>
                </div>
                {event.description && <span className="text-[.84rem] text-slate">{event.description}</span>}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[.76rem] text-muted">
                    {start}
                    {end && ` to ${end}`}
                  </span>
                  {event.isOffDay && (
                    <span className="rounded-full bg-[#F9C9D1] px-[9px] py-[3px] text-[.7rem] font-bold text-[#8E0A20]">Off Day</span>
                  )}
                  {event.specialSchedule && (
                    <span className="rounded-full bg-day-special-bg px-[9px] py-[3px] text-[.7rem] font-bold text-day-special-fg">
                      Special Schedule
                    </span>
                  )}
                  {event.eventType && eventTypeObj && (
                    <span
                      className="rounded-full px-[9px] py-[3px] text-[.7rem] font-bold"
                      style={{ background: typeColor, color: getContrastYIQ(typeColor) }}
                    >
                      {event.eventType}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState icon="bi-calendar-x" title="No events in this range" className="py-4" />
      )}

      {/* Create / edit form */}
      <div className="flex flex-col gap-3 border-t border-divider pt-4">
        <div className="flex items-center gap-2">
          <span className="flex-grow font-bold text-navy">{editingEvent ? "Edit Event" : "Create New Event"}</span>
          {editingEvent && (
            <span className="rounded-full bg-amber-tint px-2.5 py-0.5 text-[.72rem] font-bold text-amber">Editing</span>
          )}
        </div>
        <label className="lbl">
          Title
          <input
            type="text"
            className="fld"
            placeholder="Event title"
            value={form.title || ""}
            onChange={(e) => setField("title", e.target.value)}
          />
        </label>
        <label className="lbl">
          Description
          <textarea
            className="fld"
            rows={2}
            placeholder="Optional"
            value={form.description || ""}
            onChange={(e) => setField("description", e.target.value)}
          />
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="lbl">
            Start Date
            <input
              type="date"
              className="fld"
              value={editingEvent ? toInputDate(editingEvent.startDate) : toInputDate(selectedDate)}
              onChange={(e) => {
                if (editingEvent) setEditingEvent({ ...editingEvent, startDate: e.target.value });
                else setSelectedDate(e.target.value);
              }}
            />
          </label>
          <label className="lbl">
            End Date
            <input
              type="date"
              className="fld"
              value={
                editingEvent
                  ? toInputDate(editingEvent.endDate) || toInputDate(editingEvent.startDate)
                  : toInputDate(selectedEndDate) || toInputDate(selectedDate)
              }
              onChange={(e) => {
                if (editingEvent) setEditingEvent({ ...editingEvent, endDate: e.target.value });
                else setSelectedEndDate(e.target.value);
              }}
            />
          </label>
        </div>
        <label className="lbl">
          Event Type
          <span className="flex items-center gap-2">
            <select
              className="fld"
              required
              value={form.eventType || ""}
              onChange={(e) => setField("eventType", e.target.value)}
            >
              <option value="" disabled>
                Select event type
              </option>
              {eventTypes.map((et) => (
                <option key={et._id} value={et.name}>
                  {et.name}
                </option>
              ))}
            </select>
            {selectedType && (
              <span
                className="h-6 w-6 shrink-0 rounded-full border border-line"
                style={{ background: selectedType.color || DEFAULT_TYPE_COLOR }}
                title={selectedType.name}
              />
            )}
          </span>
        </label>
        <label className="lbl">
          Special Schedule
          <select
            className="fld"
            value={form.specialSchedule || ""}
            onChange={(e) => setField("specialSchedule", e.target.value === "" ? null : e.target.value)}
          >
            <option value="">No Special Schedule</option>
            {specialSchedules.map((sch) => (
              <option key={sch._id} value={sch._id}>
                {sch.Name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-[.88rem] font-semibold">
          <input
            type="checkbox"
            checked={!!form.isOffDay}
            onChange={(e) => setField("isOffDay", e.target.checked)}
          />
          Off Day
        </label>
        {editingEvent ? (
          <div className="flex gap-2">
            <button type="button" className="btn-primary flex-1 rounded-[10px] p-3 text-[.92rem]" onClick={handleUpdateEvent} disabled={busy}>
              {busy ? "Saving…" : "Save Changes"}
            </button>
            <button type="button" className="btn-outline rounded-[10px] p-3 text-[.92rem]" onClick={() => setEditingEvent(null)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="btn-primary rounded-[10px] p-3 text-[.92rem]" onClick={handleCreateEvent} disabled={busy}>
            {busy ? "Creating…" : "Create Event"}
          </button>
        )}
      </div>
    </section>
  );
}
