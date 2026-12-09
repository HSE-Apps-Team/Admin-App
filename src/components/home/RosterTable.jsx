import React, { useCallback, useEffect, useRef, useState } from "react";

import SectionHeader from "@/src/components/ui/SectionHeader";
import { EmptyState, ErrorState, LoadingState, Spinner } from "@/src/components/ui/States";
import { useToast } from "@/src/components/ui/Toast";
import { formatDate, nf, ssotFetch } from "@/src/lib/ssot/client";

const COLUMNS = [
  { key: "studentId", label: "ID" },
  { key: "lName", label: "Name" },
  { key: "email", label: "Email" },
  { key: "gradYear", label: "Grad year" },
  { key: null, label: "Status" },
  { key: null, label: "Source" },
  { key: "addedAt", label: "Added" },
];

const DEFAULTS = { q: "", status: "active", gradYear: "", source: "", sort: "lName", dir: "asc", pageSize: "25" };

function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function Badge({ tone, children }) {
  const tones = {
    green: "bg-green-tint text-green",
    gray: "bg-seg text-muted",
    blue: "bg-tint text-royal",
    amber: "bg-amber-tint text-amber",
  };
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[.75rem] font-bold ${tones[tone]}`}>{children}</span>;
}

export default function RosterTable() {
  const toast = useToast();
  const [filters, setFilters] = useState(DEFAULTS);
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim(), 300);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const reqId = useRef(0);

  const params = useCallback(
    (extra = {}) => {
      const p = { ...filters, q, page: String(page), ...extra };
      for (const k of Object.keys(p)) if (p[k] === "") delete p[k];
      return new URLSearchParams(p);
    },
    [filters, q, page]
  );

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError("");
    try {
      const res = await ssotFetch(`/api/ssot/roster/students?${params()}`);
      if (id !== reqId.current) return; // a newer search already started
      setData(res);
      if (res.page !== page) setPage(res.page);
    } catch (err) {
      if (id === reqId.current) setError(err.message);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [params, page]);

  useEffect(() => {
    load();
  }, [load]);

  // Any filter or search change goes back to page 1.
  useEffect(() => setPage(1), [filters, q]);

  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const sortBy = (key) =>
    setFilters((f) => ({ ...f, sort: key, dir: f.sort === key && f.dir === "asc" ? "desc" : "asc" }));
  const filtered = search || Object.keys(DEFAULTS).some((k) => k !== "q" && k !== "sort" && k !== "dir" && k !== "pageSize" && filters[k] !== DEFAULTS[k]);
  const reset = () => {
    setSearch("");
    setFilters((f) => ({ ...DEFAULTS, sort: f.sort, dir: f.dir, pageSize: f.pageSize }));
  };

  const download = async () => {
    setExporting(true);
    try {
      const res = await ssotFetch(`/api/ssot/roster/students?${params({ all: "1", page: "" })}`);
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.json_to_sheet(
        res.rows.map((r) => ({
          "Student ID": r.studentId,
          "First name": r.fName,
          "Last name": r.lName,
          Email: r.email,
          "Grad year": r.gradYear,
          Status: r.active ? "Active" : "Inactive",
          Source: r.source === "manual" ? "Added manually" : "Roster",
          "Added by": r.addedBy || "",
          Added: formatDate(r.addedAt),
        }))
      );
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Roster");
      XLSX.writeFile(wb, `roster-${new Date().toISOString().slice(0, 10)}.csv`, { bookType: "csv" });
      if (res.total > res.rows.length) toast.success(`Downloaded the first ${nf(res.rows.length)} of ${nf(res.total)} students.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting(false);
    }
  };

  const rows = data?.rows || [];
  const from = data && data.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const to = data ? from + rows.length - (rows.length ? 1 : 0) : 0;

  return (
    <section id="roster-table" className="card scroll-mt-6 gap-4 p-7">
      <SectionHeader
        icon="bi-people-fill"
        title="Student roster"
        subtitle={
          data
            ? `${nf(data.counts.active)} active · ${nf(data.counts.inactive)} inactive. Search and filter everyone in HSE-SSOT.`
            : "Search and filter everyone in HSE-SSOT."
        }
      >
        <button type="button" className="btn-outline" onClick={download} disabled={exporting || !data?.total}>
          {exporting ? <Spinner /> : <i className="bi bi-download" aria-hidden="true" />} Download CSV
        </button>
      </SectionHeader>

      <div className="flex flex-wrap items-center gap-2.5 rounded-xl bg-soft px-3.5 py-2.5">
        <div className="relative flex-[1_1_240px]">
          <i className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" aria-hidden="true" />
          <input
            type="search"
            className="fld pl-9"
            placeholder="Search name, ID or email"
            aria-label="Search students by name, ID or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="fld w-auto" aria-label="Filter by status" value={filters.status} onChange={setFilter("status")}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="all">All statuses</option>
        </select>
        <select className="fld w-auto" aria-label="Filter by grad year" value={filters.gradYear} onChange={setFilter("gradYear")}>
          <option value="">All grad years</option>
          {(data?.gradYears || []).map((y) => (
            <option key={y} value={y}>
              Class of {y}
            </option>
          ))}
        </select>
        <select className="fld w-auto" aria-label="Filter by source" value={filters.source} onChange={setFilter("source")}>
          <option value="">All sources</option>
          <option value="roster">Roster upload</option>
          <option value="manual">Added manually</option>
        </select>
        {filtered && (
          <button type="button" className="text-[.85rem] font-semibold text-royal hover:text-real-red" onClick={reset}>
            Clear filters
          </button>
        )}
      </div>

      {loading && !data ? (
        <LoadingState label="Loading roster…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="bi-people"
          title={filtered ? "No students match" : "No students yet"}
          message={filtered ? "Try a different search or clear the filters." : "Upload a roster to add students."}
        />
      ) : (
        <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
          <table className="w-full border-collapse text-left text-[.88rem]">
            <thead>
              <tr className="border-b border-line text-[.78rem] text-muted">
                {COLUMNS.map((c) => {
                  const active = c.key && filters.sort === c.key;
                  return (
                    <th
                      key={c.label}
                      scope="col"
                      className="whitespace-nowrap px-2 py-2 font-semibold"
                      aria-sort={active ? (filters.dir === "asc" ? "ascending" : "descending") : undefined}
                    >
                      {c.key ? (
                        <button
                          type="button"
                          className={`inline-flex items-center gap-1 hover:text-royal ${active ? "text-navy" : ""}`}
                          onClick={() => sortBy(c.key)}
                        >
                          {c.label}
                          <i
                            className={`bi ${active ? (filters.dir === "asc" ? "bi-caret-up-fill" : "bi-caret-down-fill") : "bi-chevron-expand text-faint"}`}
                            aria-hidden="true"
                          />
                        </button>
                      ) : (
                        c.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.studentId} className={`border-b border-divider hover:bg-soft ${s.active ? "" : "text-muted"}`}>
                  <td className="whitespace-nowrap px-2 py-2.5 font-mono text-[.82rem]">{s.studentId}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 font-semibold">
                    {s.lName}, {s.fName}
                  </td>
                  <td className="px-2 py-2.5 break-all">{s.email}</td>
                  <td className="px-2 py-2.5">{s.gradYear}</td>
                  <td className="px-2 py-2.5">{s.active ? <Badge tone="green">Active</Badge> : <Badge tone="gray">Inactive</Badge>}</td>
                  <td className="px-2 py-2.5">
                    {s.source === "manual" ? <Badge tone="amber">Manual</Badge> : <Badge tone="blue">Roster</Badge>}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-[.8rem] text-muted" title={s.addedBy ? `Added by ${s.addedBy}` : undefined}>
                    {formatDate(s.addedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.total > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-[.85rem] text-muted">
          <span>
            {nf(from)}–{nf(to)} of {nf(data.total)}
          </span>
          <span className="flex-grow" />
          <label className="flex items-center gap-2">
            Rows
            <select className="fld w-auto py-1.5" value={filters.pageSize} onChange={setFilter("pageSize")}>
              {[25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-1">
            <button type="button" className="icon-btn" aria-label="First page" disabled={page <= 1} onClick={() => setPage(1)}>
              <i className="bi bi-chevron-double-left" />
            </button>
            <button type="button" className="icon-btn" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <i className="bi bi-chevron-left" />
            </button>
            <span className="px-2">
              Page {nf(data.page)} of {nf(data.pages)}
            </span>
            <button type="button" className="icon-btn" aria-label="Next page" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
              <i className="bi bi-chevron-right" />
            </button>
            <button type="button" className="icon-btn" aria-label="Last page" disabled={page >= data.pages} onClick={() => setPage(data.pages)}>
              <i className="bi bi-chevron-double-right" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
