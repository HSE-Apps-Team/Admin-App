import React, { useEffect, useState } from "react";

import SectionHeader from "@/src/components/ui/SectionHeader";
import { useToast } from "@/src/components/ui/Toast";
import { useConfirm } from "@/src/components/ui/Confirm";
import { EmptyState, ErrorState, LoadingState } from "@/src/components/ui/States";

// Event types (name + color) used to color events on the calendar.
// Requests (unchanged):
//   GET    /api/schedule/eventTypes            (on mount)
//   POST   /api/schedule/eventTypes  { name, color }
//   PUT    /api/schedule/eventTypes  { ...type, id: type._id }
//   DELETE /api/schedule/eventTypes  { id }

const DEFAULT_COLOR = "#2196f3";

export default function EventTypeEditor({ refresh }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [eventTypes, setEventTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [newEventType, setNewEventType] = useState({ name: "", color: DEFAULT_COLOR });
  const [editingEventType, setEditingEventType] = useState(null);

  const fetchEventTypes = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/schedule/eventTypes");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setEventTypes(data);
    } catch {
      setEventTypes([]);
      setLoadError("Couldn't load event types.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEventTypes();
  }, []);

  const handleCreate = async () => {
    try {
      const res = await fetch("/api/schedule/eventTypes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newEventType),
      });
      if (!res.ok) throw new Error();
      const result = await res.json();
      setEventTypes([...eventTypes, { ...newEventType, _id: result._id }]);
      setNewEventType({ name: "", color: DEFAULT_COLOR });
      toast.success("Event type created.");
      refresh();
    } catch {
      toast.error("Couldn't create the event type. Please try again.");
    }
  };

  const handleUpdate = async () => {
    if (!editingEventType) return;
    try {
      const res = await fetch("/api/schedule/eventTypes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...editingEventType, id: editingEventType._id }),
      });
      if (!res.ok) throw new Error();
      setEventTypes(eventTypes.map((et) => (et._id === editingEventType._id ? editingEventType : et)));
      setEditingEventType(null);
      toast.success("Event type saved.");
      refresh();
    } catch {
      toast.error("Couldn't save the event type. Please try again.");
    }
  };

  const handleDelete = async (et) => {
    const ok = await confirm({
      title: "Delete this event type?",
      message: (
        <>
          <b>{et.name || "This type"}</b> will be removed. Events that use it keep the name but lose their color.
        </>
      ),
      confirmLabel: "Delete type",
      danger: true,
    });
    if (!ok) return;
    const id = et._id;
    try {
      const res = await fetch("/api/schedule/eventTypes", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error();
      setEventTypes(eventTypes.filter((t) => t._id !== id));
      if (editingEventType && editingEventType._id === id) setEditingEventType(null);
      toast.success("Event type deleted.");
      refresh();
    } catch {
      toast.error("Couldn't delete the event type. Please try again.");
    }
  };

  const form = editingEventType || newEventType;
  const setField = (field, value) => {
    if (editingEventType) setEditingEventType({ ...editingEventType, [field]: value });
    else setNewEventType({ ...newEventType, [field]: value });
  };

  return (
    <section className="card gap-3.5 p-6">
      <SectionHeader icon="bi-tags-fill" size="md" title="Event Types" />

      {loading ? (
        <LoadingState label="Loading event types…" className="py-4" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={fetchEventTypes} />
      ) : eventTypes.length === 0 ? (
        <EmptyState icon="bi-tags" title="No event types yet" className="py-4" />
      ) : (
        <div className="flex flex-wrap gap-2">
          {eventTypes.map((et) => (
            <span
              key={et._id}
              className={`flex items-center gap-2 rounded-full py-1.5 pl-3 pr-1.5 text-[.85rem] font-semibold ${
                editingEventType?._id === et._id ? "bg-tint ring-2 ring-royal/40" : "bg-soft"
              }`}
            >
              <span className="h-3 w-3 rounded-full" style={{ background: et.color || DEFAULT_COLOR }} />
              {et.name}
              <button
                type="button"
                aria-label={`Edit event type ${et.name}`}
                className="p-1 text-muted hover:text-royal"
                onClick={() => setEditingEventType(et)}
              >
                <i className="bi bi-pencil" />
              </button>
              <button
                type="button"
                aria-label={`Delete event type ${et.name}`}
                className="p-1 text-red-dark hover:text-real-red"
                onClick={() => handleDelete(et)}
              >
                <i className="bi bi-x-lg" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-1.5 pt-1.5">
        {editingEventType && <span className="text-[.78rem] font-semibold text-amber">Editing “{editingEventType.name}”</span>}
        <div className="flex gap-2">
          <input
            className="fld"
            placeholder="New type name"
            aria-label="Event type name"
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
          />
          <input
            type="color"
            aria-label="Color (avoid blue or gray)"
            title="Color (avoid blue or gray)"
            value={form.color || DEFAULT_COLOR}
            onChange={(e) => setField("color", e.target.value)}
            className="h-10 w-11 shrink-0 cursor-pointer rounded-fld border border-field p-0.5"
          />
          {editingEventType ? (
            <>
              <button type="button" className="btn-primary whitespace-nowrap px-3.5" onClick={handleUpdate}>
                Save
              </button>
              <button type="button" className="btn-outline whitespace-nowrap px-3.5" onClick={() => setEditingEventType(null)}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="btn-primary whitespace-nowrap px-3.5" onClick={handleCreate}>
              Create
            </button>
          )}
        </div>
        <span className="text-[.74rem] text-muted">Avoid blue or gray so events don&apos;t blend in with day colors.</span>
      </div>
    </section>
  );
}
