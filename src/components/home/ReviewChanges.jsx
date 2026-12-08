import React, { useCallback, useEffect, useMemo, useState } from "react";

import SectionHeader from "@/src/components/ui/SectionHeader";
import Modal from "@/src/components/ui/Modal";
import { EmptyState, ErrorState, LoadingState } from "@/src/components/ui/States";
import { useToast } from "@/src/components/ui/Toast";
import { useConfirm } from "@/src/components/ui/Confirm";
import {
  ACTION_STYLES,
  OUTCOME_STYLES,
  changePairs,
  formatDateTime,
  nf,
  ssotFetch,
} from "@/src/lib/ssot/client";
import { gradYearRange, validateStudent } from "@/src/lib/ssot/validation";

const PAGE = 8;
const DATE_FILTERS = [
  { value: "", label: "Any time" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

function EditStudentModal({ change, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    fName: change?.student?.fName || "",
    lName: change?.student?.lName || "",
    email: change?.student?.email || "",
    gradYear: change?.student?.gradYear ? String(change.student.gradYear) : "",
  }));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const { min, max } = gradYearRange();

  const save = async () => {
    const { reasons } = validateStudent({ ...form, studentId: change.studentId });
    if (reasons.length) {
      setErrors(reasons);
      return;
    }
    setSaving(true);
    try {
      await ssotFetch("/api/ssot/changes", { method: "POST", body: { op: "edit", id: change.id, student: form } });
      toast.success("Student record fixed and change marked as edited.");
      onSaved();
    } catch (err) {
      setErrors([err.message]);
    } finally {
      setSaving(false);
    }
  };

  const field = (key, label, props = {}) => (
    <label className="lbl">
      {label}
      <input className="fld" value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} {...props} />
    </label>
  );

  return (
    <Modal
      open
      title={`Edit student ${change.studentId}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save and resolve"}
          </button>
        </>
      }
    >
      <p className="m-0 text-[.88rem] text-muted">
        Fix the student&apos;s record. Saving marks this change as resolved (edited), and it leaves the queue.
      </p>
      {errors.length > 0 && (
        <ul className="m-0 list-disc rounded-xl border border-red-line bg-red-wash py-2.5 pl-8 pr-4 text-[.85rem] text-red-dark" role="alert">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-3">
        {field("fName", "First name *", { required: true, autoFocus: true })}
        {field("lName", "Last name *", { required: true })}
      </div>
      {field("email", "Email *", { type: "email", required: true, placeholder: "name@hsestudents.org" })}
      {field("gradYear", "Grad year *", { inputMode: "numeric", required: true, placeholder: `${min}–${max}` })}
    </Modal>
  );
}

export default function ReviewChanges({ onOpenCount }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState("open");
  const [filters, setFilters] = useState({ app: "", action: "", days: "" });
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(() => new Set());
  const [shown, setShown] = useState(PAGE);
  const [busy, setBusy] = useState(null); // id or "bulk"
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const q = new URLSearchParams({ status: tab, ...filters });
      const res = await ssotFetch(`/api/ssot/changes?${q}`);
      setData(res);
      onOpenCount?.(res.openCount);
    } catch (err) {
      setError(err.message);
      onOpenCount?.(null);
    } finally {
      setLoading(false);
    }
  }, [tab, filters, onOpenCount]);

  useEffect(() => {
    load();
    setSelected(new Set());
    setShown(PAGE);
  }, [load]);

  const changes = useMemo(() => data?.changes || [], [data]);
  const visible = changes.slice(0, shown);
  const openTab = tab === "open";
  const allSelected = openTab && changes.length > 0 && changes.every((c) => selected.has(c.id));

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(changes.map((c) => c.id)));

  const approve = async (ids) => {
    setBusy(ids.length > 1 ? "bulk" : ids[0]);
    try {
      const res = await ssotFetch("/api/ssot/changes", { method: "POST", body: { op: "approve", ids } });
      toast.success(
        res.skipped
          ? `Approved ${res.approved}. ${res.skipped} had already been reviewed.`
          : `Approved ${res.approved} ${res.approved === 1 ? "change" : "changes"}.`
      );
      setSelected(new Set());
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  const undo = async (c) => {
    const name = c.student ? `${c.student.fName} ${c.student.lName}` : `student ${c.studentId}`;
    const ok = await confirm({
      title: "Undo this change?",
      message:
        c.action === "correction" ? (
          <>The old values go back on <b>{name}</b>&apos;s record, and the change is marked as undone.</>
        ) : (
          <>
            <b>{name}</b> will be set to inactive (students are never deleted), and the change is marked as undone.
          </>
        ),
      confirmLabel: "Undo change",
      danger: true,
    });
    if (!ok) return;
    setBusy(c.id);
    try {
      await ssotFetch("/api/ssot/changes", { method: "POST", body: { op: "undo", id: c.id } });
      toast.success("Change undone.");
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const openCount = data?.openCount;

  return (
    <section id="review" className="card scroll-mt-6 gap-4 p-7">
      <SectionHeader
        icon="bi-inbox-fill"
        tone="red"
        title="Review student changes"
        subtitle="These changes were made by staff in other apps. Approve them, fix a typo, or undo."
      >
        <div className="flex gap-1 rounded-[10px] bg-seg p-1" role="tablist" aria-label="Change status">
          {[
            ["open", `To review${openCount != null ? ` (${nf(openCount)})` : ""}`],
            ["reviewed", "Reviewed"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`rounded-lg px-3.5 py-[7px] text-[.85rem] ${
                tab === key ? "bg-white font-semibold text-navy shadow-sm" : "font-medium text-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </SectionHeader>

      <div className="flex flex-wrap items-center gap-2.5 rounded-xl bg-soft px-3.5 py-2.5">
        {openTab ? (
          <label className="flex items-center gap-2 text-[.85rem] font-semibold">
            <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={!changes.length} aria-label="Select all" />
            {selected.size ? `${selected.size} selected` : "Select all"}
          </label>
        ) : (
          <span className="text-[.85rem] font-semibold text-muted">Resolved changes are kept here for the record.</span>
        )}
        <span className="flex-grow" />
        <select className="fld w-auto" aria-label="Filter by app" value={filters.app} onChange={setFilter("app")}>
          <option value="">All apps</option>
          {(data?.apps || []).map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select className="fld w-auto" aria-label="Filter by action" value={filters.action} onChange={setFilter("action")}>
          <option value="">All actions</option>
          {Object.entries(ACTION_STYLES).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <select className="fld w-auto" aria-label="Filter by date" value={filters.days} onChange={setFilter("days")}>
          {DATE_FILTERS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
        {openTab && (
          <button
            type="button"
            className="btn-primary"
            disabled={!selected.size || busy === "bulk"}
            onClick={() => approve([...selected])}
          >
            <i className="bi bi-check2-all" aria-hidden="true" /> {busy === "bulk" ? "Approving…" : "Approve selected"}
          </button>
        )}
      </div>

      {loading && !data ? (
        <LoadingState label="Loading changes…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : changes.length === 0 ? (
        <EmptyState
          icon={openTab ? "bi-check2-circle" : "bi-archive"}
          title={openTab ? "Nothing to review" : "No reviewed changes yet"}
          message={
            openTab
              ? filters.app || filters.action || filters.days
                ? "No unreviewed changes match these filters."
                : "When staff add, reactivate or edit students in other apps, those changes show up here."
              : "Approved, edited and undone changes show up here."
          }
        />
      ) : (
        <div className={`flex flex-col ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
          {visible.map((c) => {
            const a = ACTION_STYLES[c.action] || ACTION_STYLES.correction;
            const name = c.student ? `${c.student.fName} ${c.student.lName}` : "Unknown student";
            const outcome = OUTCOME_STYLES[c.reviewOutcome];
            return (
              <div key={c.id} className="flex flex-wrap items-center gap-4 border-t border-divider px-1 py-3.5">
                {openTab && (
                  <input
                    type="checkbox"
                    aria-label={`Select change for ${name}`}
                    checked={selected.has(c.id)}
                    onChange={() => toggle(c.id)}
                  />
                )}
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: a.bg, color: a.fg }}
                  aria-hidden="true"
                >
                  <i className={`bi ${a.icon}`} />
                </span>
                <div className="flex min-w-0 flex-[1_1_200px] flex-col leading-snug">
                  <b className="text-[.95rem]">{name}</b>
                  <span className="text-[.8rem] text-muted">
                    ID {c.studentId} · {a.label}
                  </span>
                </div>
                <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5 text-[.88rem]">
                  {changePairs(c).map((p, i) => (
                    <span key={i} className="flex flex-wrap items-center gap-2">
                      {p.label && <span className="text-[.75rem] font-semibold text-muted">{p.label}</span>}
                      <span className="text-muted line-through">{p.old}</span>
                      <i className="bi bi-arrow-right text-faint" aria-label="changed to" />
                      <b className="text-navy">{p.new}</b>
                    </span>
                  ))}
                </div>
                <span className="flex-[1_1_180px] text-[.8rem] leading-snug text-muted">
                  {c.changedBy} · {c.app}
                  <br />
                  {formatDateTime(c.changedAt)}
                </span>
                {openTab ? (
                  <div className="flex gap-2">
                    <button type="button" className="btn-secondary" disabled={busy === c.id} onClick={() => approve([c.id])}>
                      Approve
                    </button>
                    <button type="button" className="btn-outline px-3.5" disabled={busy === c.id || !c.student} onClick={() => setEditing(c)}>
                      Edit
                    </button>
                    <button type="button" className="btn-outline-danger px-3.5" disabled={busy === c.id} onClick={() => undo(c)}>
                      Undo
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-end gap-1 text-right">
                    {outcome && (
                      <span className="rounded-full px-2.5 py-0.5 text-[.75rem] font-bold" style={{ background: outcome.bg, color: outcome.fg }}>
                        <i className={`bi ${outcome.icon}`} aria-hidden="true" /> {outcome.label}
                      </span>
                    )}
                    <span className="text-[.75rem] text-muted">
                      {c.reviewedBy} · {formatDateTime(c.reviewedAt)}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {changes.length > shown && (
        <button type="button" className="self-start text-[.88rem] font-semibold text-royal hover:text-real-red" onClick={() => setShown((s) => s + 20)}>
          Show {Math.min(20, changes.length - shown)} more
        </button>
      )}
      {data?.truncated && changes.length <= shown && (
        <span className="text-[.8rem] text-muted">Showing the newest 300. Use the filters to narrow the list.</span>
      )}

      {editing && (
        <EditStudentModal
          change={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </section>
  );
}
