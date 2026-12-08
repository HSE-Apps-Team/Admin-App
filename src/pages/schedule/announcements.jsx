import React, { useCallback, useEffect, useState } from "react";

import ScheduleLayout from "@/src/components/layout/ScheduleLayout";
import SectionHeader from "@/src/components/ui/SectionHeader";
import { ListState } from "@/src/components/ui/States";
import { useToast } from "@/src/components/ui/Toast";
import { useConfirm } from "@/src/components/ui/Confirm";
import { responseMessage } from "@/src/lib/schedule/labels";

// Announcements shown to students in the Schedule App.
//   Load:   GET    /api/schedule/announcements
//   Create: POST   /api/schedule/announcements   { Date, Title, Content }
//   Delete: DELETE /api/schedule/announcements/  { id }

// Stored Date is "M/D/YYYY" (en-US, UTC). Split it for the date badge.
function dateBadge(stored) {
  const d = new Date(stored);
  if (!stored || Number.isNaN(d.getTime())) return { mon: "", day: stored || "" };
  return {
    mon: d.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
    day: String(d.getDate()),
  };
}

export default function AnnouncementPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [announcements, setAnnouncements] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [posting, setPosting] = useState(false);
  const [form, setForm] = useState({ date: "", title: "", content: "" });

  const load = useCallback(() => {
    setLoadError("");
    setAnnouncements(null);
    fetch("/api/schedule/announcements")
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed with status ${res.status}`);
        return res.json();
      })
      .then((data) => setAnnouncements(data))
      .catch((err) => setLoadError(`Couldn't load announcements. ${err.message}`));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Posts a new announcement; on success clears the form and adds it to the list. */
  const handleSubmit = (e) => {
    e.preventDefault();
    const newBody = {
      Date: new Date(form.date).toLocaleDateString("en-US", {
        timeZone: "UTC",
      }),
      Title: form.title,
      Content: form.content,
    };
    setPosting(true);
    fetch("/api/schedule/announcements", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(newBody),
    })
      .then((res) =>
        res.json().then((data) => {
          if (data._id) {
            toast.success("Announcement Successfully Added!");
            setForm({ date: "", title: "", content: "" });
            setAnnouncements((prev) => [...prev, { ...newBody, _id: data._id }]);
          } else {
            toast.error(`Couldn't post the announcement. ${data?.message || ""}`.trim());
          }
        })
      )
      .catch(() => toast.error("Couldn't post the announcement. Check your connection and try again."))
      .finally(() => setPosting(false));
  };

  /** Deletes an announcement after a confirmation. */
  const handleDelete = async (announcement) => {
    const ok = await confirm({
      title: "Delete this announcement?",
      message: (
        <>
          <b>{announcement.Title}</b> will disappear from the Schedule App.
        </>
      ),
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;

    const id = announcement._id;
    try {
      const res = await fetch("/api/schedule/announcements/", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: id,
        }),
      });
      if (res.status == 200) {
        setAnnouncements((prev) => {
          const newAnnouncements = [...prev];
          newAnnouncements.splice(
            newAnnouncements.findIndex((a) => a._id == id),
            1
          );
          return newAnnouncements;
        });
        toast.success("Announcement deleted.");
      } else {
        toast.error(`Couldn't delete the announcement. ${await responseMessage(res)}`);
      }
    } catch {
      toast.error("Couldn't delete the announcement. Check your connection and try again.");
    }
  };

  return (
    <ScheduleLayout tab="announcements" title="Announcements">
      <section className="card mx-auto w-full max-w-[860px] gap-4 p-6">
        <SectionHeader
          icon="bi-megaphone-fill"
          tone="red"
          title="Announcements"
          subtitle="Shown to students in the Schedule App."
        />

        <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 rounded-[14px] bg-soft p-4">
          <label className="lbl">
            Title
            <input
              required
              id="title"
              type="text"
              className="fld"
              placeholder="Yearbook orders close Friday"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </label>
          <label className="lbl">
            Message
            <textarea
              required
              id="content"
              rows={3}
              className="fld"
              placeholder="What should students know?"
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
            />
          </label>
          <div className="flex flex-wrap items-end gap-2.5">
            <label className="lbl flex-[0_1_200px]">
              Date
              <input
                required
                id="date"
                type="date"
                className="fld"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              />
            </label>
            <span className="flex-grow" />
            <button type="submit" disabled={posting} className="btn-danger px-[22px] py-2.5 text-[.9rem]">
              <i className="bi bi-send" aria-hidden="true" /> {posting ? "Posting…" : "Post announcement"}
            </button>
          </div>
        </form>

        <ListState
          loading={!announcements && !loadError}
          error={loadError}
          onRetry={load}
          empty={announcements && announcements.length === 0}
          emptyIcon="bi-megaphone"
          emptyTitle="No announcements"
          emptyMessage="Posted announcements show up here."
          loadingLabel="Loading announcements…"
        >
          <div className="flex flex-col">
            {/* Newest first (the API returns oldest first). */}
            {[...(announcements || [])].reverse().map((announcement) => {
              const b = dateBadge(announcement.Date);
              return (
                <div key={announcement._id} className="flex items-start gap-3.5 border-t border-divider px-1 py-3.5">
                  <span className="min-w-[54px] rounded-[10px] bg-tint py-1.5 text-center text-[.8rem] font-bold leading-tight text-royal">
                    {b.mon}
                    <br />
                    <span className="text-[1.1rem]">{b.day}</span>
                  </span>
                  <div className="flex min-w-0 flex-grow flex-col gap-0.5">
                    <b className="text-[.95rem]">{announcement.Title}</b>
                    <span className="whitespace-pre-line break-words text-[.85rem] text-muted">{announcement.Content}</span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete announcement ${announcement.Title}`}
                    className="icon-btn text-red-dark"
                    onClick={() => handleDelete(announcement)}
                  >
                    <i className="bi bi-trash3" />
                  </button>
                </div>
              );
            })}
          </div>
        </ListState>
      </section>
    </ScheduleLayout>
  );
}
