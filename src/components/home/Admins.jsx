import React, { useCallback, useEffect, useState } from "react";

import { ErrorState, LoadingState, EmptyState } from "@/src/components/ui/States";
import { useToast } from "@/src/components/ui/Toast";
import { useConfirm } from "@/src/components/ui/Confirm";
import { initialsOf, ssotFetch } from "@/src/lib/ssot/client";
import { SCHOOL_ADMIN_EMAIL_DOMAIN, validateAdmin } from "@/src/lib/ssot/validation";

const LISTS = [
  { key: "school", title: "School admins", note: `Must use ${SCHOOL_ADMIN_EMAIL_DOMAIN}`, ph: `Email * (name${SCHOOL_ADMIN_EMAIL_DOMAIN})` },
  { key: "other", title: "Other app admins", note: "HSE Apps team and helpers", ph: "Email *" },
];

const EMPTY = { id: "", fName: "", lName: "", email: "" };

function AdminFields({ value, onChange, list, ph, idPrefix }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <>
      <input className="fld flex-[1_1_80px]" placeholder="ID *" aria-label="Admin ID, required" required value={value.id} onChange={set("id")} id={`${idPrefix}-id`} />
      <input className="fld flex-[1_1_90px]" placeholder="First name *" aria-label="First name, required" required value={value.fName} onChange={set("fName")} />
      <input className="fld flex-[1_1_90px]" placeholder="Last name *" aria-label="Last name, required" required value={value.lName} onChange={set("lName")} />
      <input
        className="fld flex-[2_1_160px]"
        type="email"
        placeholder={ph}
        aria-label={list === "school" ? `Email, required, must end in ${SCHOOL_ADMIN_EMAIL_DOMAIN}` : "Email, required"}
        required
        value={value.email}
        onChange={set("email")}
      />
    </>
  );
}

function AdminList({ list, rows, totalAdmins, onChanged }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [draft, setDraft] = useState(EMPTY);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null); // { originalId, ...fields }
  const [busy, setBusy] = useState(null);

  const check = (v) => {
    const { reasons } = validateAdmin(list.key, v);
    if (reasons.length) {
      toast.error(reasons.join(". ") + ".");
      return false;
    }
    return true;
  };

  const add = async (e) => {
    e.preventDefault();
    if (!check(draft)) return;
    setAdding(true);
    try {
      await ssotFetch("/api/ssot/admins", { method: "POST", body: { list: list.key, ...draft } });
      toast.success(`${draft.fName} ${draft.lName} added.`);
      setDraft(EMPTY);
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAdding(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (!check(editing)) return;
    setBusy(editing.originalId);
    try {
      await ssotFetch("/api/ssot/admins", { method: "PUT", body: { list: list.key, ...editing } });
      toast.success("Admin saved.");
      setEditing(null);
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (a) => {
    const ok = await confirm({
      title: `Remove ${a.fName} ${a.lName}?`,
      message: (
        <>
          They lose access to HSE Admin. Removing is permanent: to give access back, add them again.
        </>
      ),
      confirmLabel: "Remove admin",
      danger: true,
    });
    if (!ok) return;
    setBusy(a.id);
    try {
      await ssotFetch("/api/ssot/admins", { method: "DELETE", body: { list: list.key, id: a.id } });
      toast.success(`${a.fName} ${a.lName} removed.`);
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  const isLast = totalAdmins <= 1;

  return (
    <div className="card gap-1.5 p-6">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[1.1rem] font-bold text-navy">{list.title}</span>
        <span className="text-[.8rem] text-muted">{list.note} · * required</span>
      </div>

      {rows.length === 0 && <EmptyState icon="bi-people" title="No admins in this list" className="border-t border-divider py-5" />}

      {rows.map((a) =>
        editing?.originalId === a.id ? (
          <form key={a.id} onSubmit={save} className="flex flex-wrap gap-2 border-t border-divider py-2.5">
            <AdminFields value={editing} onChange={(v) => setEditing({ ...v, originalId: a.id })} list={list.key} ph={list.ph} idPrefix={`edit-${list.key}`} />
            <div className="flex gap-2">
              <button type="submit" className="btn-primary" disabled={busy === a.id}>
                {busy === a.id ? "Saving…" : "Save"}
              </button>
              <button type="button" className="btn-outline" onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div key={a.id} className="flex items-center gap-3 border-t border-divider py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint text-[.78rem] font-bold text-royal" aria-hidden="true">
              {initialsOf(a.fName, a.lName)}
            </span>
            <span className="flex min-w-0 flex-grow flex-col leading-tight">
              <b className="text-[.9rem]">
                {a.fName} {a.lName}
              </b>
              <span className="truncate text-[.8rem] text-muted">
                ID {a.id} · {a.email}
              </span>
            </span>
            <button
              type="button"
              aria-label={`Edit ${a.fName} ${a.lName}`}
              className="icon-btn text-muted hover:text-royal"
              onClick={() => setEditing({ originalId: a.id, id: a.id, fName: a.fName, lName: a.lName, email: a.email })}
            >
              <i className="bi bi-pencil" />
            </button>
            <button
              type="button"
              aria-label={`Remove ${a.fName} ${a.lName}`}
              title={isLast ? "You can't remove the last admin" : undefined}
              className={`icon-btn ${isLast ? "text-field" : "text-red-dark"}`}
              disabled={isLast || busy === a.id}
              onClick={() => remove(a)}
            >
              <i className="bi bi-trash3" />
            </button>
          </div>
        )
      )}

      <form onSubmit={add} className="flex flex-wrap gap-2 border-t border-divider pt-3">
        <AdminFields value={draft} onChange={setDraft} list={list.key} ph={list.ph} idPrefix={`add-${list.key}`} />
        <button type="submit" className="btn-primary" disabled={adding}>
          <i className="bi bi-plus-lg" aria-hidden="true" /> {adding ? "Adding…" : "Add"}
        </button>
      </form>
    </div>
  );
}

export default function Admins() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setData(await ssotFetch("/api/ssot/admins"));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const total = data ? data.school.length + data.other.length : 0;

  return (
    <section id="admins" className="flex scroll-mt-6 flex-col gap-4">
      <div className="flex items-center gap-3.5">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-tint text-[1.2rem] text-royal">
          <i className="bi bi-shield-lock-fill" aria-hidden="true" />
        </span>
        <div>
          <h2 className="m-0 text-[1.4rem] font-bold text-navy">Admins</h2>
          <span className="text-[.88rem] text-muted">Both lists have the same access to HSE Admin.</span>
        </div>
      </div>
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <div className="card">
          <LoadingState label="Loading admins…" />
        </div>
      ) : (
        <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(400px,100%),1fr))]">
          {LISTS.map((l) => (
            <AdminList key={l.key} list={l} rows={data[l.key]} totalAdmins={total} onChanged={load} />
          ))}
        </div>
      )}
    </section>
  );
}
