import React, { useCallback, useEffect, useRef, useState } from "react";

import SectionHeader from "@/src/components/ui/SectionHeader";
import { ErrorState, LoadingState, Spinner } from "@/src/components/ui/States";
import { useToast } from "@/src/components/ui/Toast";
import { useConfirm } from "@/src/components/ui/Confirm";
import { formatDate, nf, ssotFetch } from "@/src/lib/ssot/client";
import {
  MAX_ROSTER_ROWS,
  ROSTER_COLUMNS,
  STUDENT_FIELD_LABELS,
  autoMapColumns,
  gradeToGradYear,
  parseGrade,
  rosterTemplateCsv,
  validateRoster,
} from "@/src/lib/ssot/validation";

// Steps: 1 Upload -> 2 Match columns -> 3 Preview -> 4 Apply.
const STEPS = ["Upload", "Match columns", "Preview", "Apply"];
const ACCEPT = ".csv,.xlsx,.xls";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const TABLE_LIMIT = 200;

/** Reads the first sheet of a .csv/.xlsx/.xls file into { headers, rows: [{ cells, rowNumber }] }. */
async function readSheet(file) {
  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  // raw: true keeps CSV cells as text, so IDs like 012345 keep their leading zero.
  const wb = XLSX.read(buf, { type: "array", raw: true, dense: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) throw new Error("The file has no sheets.");
  const grid = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "", blankrows: true });
  const isBlank = (r) => !r || r.every((c) => String(c ?? "").trim() === "");
  const headerIdx = grid.findIndex((r) => !isBlank(r));
  if (headerIdx < 0) throw new Error("The file is empty.");
  const headers = grid[headerIdx].map((h) => String(h ?? "").trim());
  const rows = [];
  for (let i = headerIdx + 1; i < grid.length; i++) {
    if (isBlank(grid[i])) continue;
    rows.push({ cells: grid[i].map((c) => String(c ?? "")), rowNumber: i + 1 });
  }
  return { headers, rows };
}

function mappedRows(sheet, mapping) {
  return sheet.rows.map((r) => {
    const o = { rowNumber: r.rowNumber };
    for (const col of ROSTER_COLUMNS) {
      const idx = mapping[col.key];
      o[col.key] = idx === null || idx === undefined ? "" : r.cells[idx] ?? "";
    }
    return o;
  });
}

function downloadTemplate() {
  const blob = new Blob([rosterTemplateCsv()], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "hse-roster-template.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function StepPills({ step }) {
  return (
    <div className="mt-2.5 flex flex-wrap justify-center gap-1.5 text-[.78rem] font-semibold">
      {STEPS.map((s, i) => (
        <span
          key={s}
          className={`rounded-full px-3 py-1 ${i === step ? "bg-royal text-white" : i < step ? "bg-tint text-royal opacity-70" : "bg-tint text-royal"}`}
          aria-current={i === step ? "step" : undefined}
        >
          {i < step && <i className="bi bi-check2 mr-1" aria-hidden="true" />}
          {i + 1} {s}
        </span>
      ))}
    </div>
  );
}

const Th = ({ children }) => <th className="border-b border-line px-3 py-2 text-left text-[.74rem] font-bold uppercase text-muted">{children}</th>;
const Td = ({ children, className = "" }) => <td className={`border-b border-divider px-3 py-2 align-top ${className}`}>{children}</td>;

function StudentTable({ rows, kind }) {
  const shown = rows.slice(0, TABLE_LIMIT);
  if (!rows.length) return <p className="m-0 py-3 text-[.85rem] text-muted">None.</p>;
  return (
    <div className="flex flex-col gap-2">
      <div className="max-h-[420px] overflow-auto rounded-xl border border-line">
        <table className="w-full border-collapse text-[.84rem]">
          <thead className="sticky top-0 bg-white">
            <tr>
              {kind === "invalid" && <Th>Row</Th>}
              <Th>Student ID</Th>
              <Th>Name</Th>
              <Th>Email</Th>
              <Th>Grad</Th>
              {(kind === "updated" || kind === "reactivated") && <Th>Changes</Th>}
              {kind === "invalid" && <Th>Why it&apos;s skipped</Th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={`${r.studentId}-${r.rowNumber ?? i}`}>
                {kind === "invalid" && <Td className="text-muted">{r.rowNumber}</Td>}
                <Td className="font-mono">{(kind === "invalid" ? r.values?.studentId : r.studentId) || "—"}</Td>
                <Td>
                  {kind === "invalid" ? `${r.values?.fName || ""} ${r.values?.lName || ""}`.trim() || "—" : `${r.fName} ${r.lName}`}
                </Td>
                <Td className="break-all">{(kind === "invalid" ? r.values?.email : r.email) || "—"}</Td>
                <Td>{(kind === "invalid" ? r.values?.gradYear : r.gradYear) || "—"}</Td>
                {(kind === "updated" || kind === "reactivated") && (
                  <Td>
                    {Object.keys(r.changes || {}).length === 0 ? (
                      <span className="text-muted">No field changes</span>
                    ) : (
                      Object.entries(r.changes).map(([f, [o, n]]) => (
                        <div key={f} className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[.74rem] font-semibold text-muted">{STUDENT_FIELD_LABELS[f] || f}</span>
                          <span className="text-muted line-through">{String(o)}</span>
                          <i className="bi bi-arrow-right text-faint" aria-label="to" />
                          <b className="text-navy">{String(n)}</b>
                        </div>
                      ))
                    )}
                  </Td>
                )}
                {kind === "invalid" && <Td className="text-red-dark">{r.reasons.join("; ")}</Td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > TABLE_LIMIT && (
        <span className="text-[.78rem] text-muted">
          Showing the first {TABLE_LIMIT} of {nf(rows.length)}.
        </span>
      )}
    </div>
  );
}

const BUCKETS = [
  { key: "new", label: "New", icon: "bi-person-plus", tone: "text-royal bg-tint" },
  { key: "updated", label: "Updated", icon: "bi-pencil", tone: "text-amber bg-amber-tint" },
  { key: "unchanged", label: "Unchanged", icon: "bi-check2", tone: "text-slate bg-soft" },
  { key: "deactivated", label: "Will be deactivated", icon: "bi-person-dash", tone: "text-red-dark bg-red-tint" },
  { key: "reactivated", label: "Reactivated", icon: "bi-arrow-repeat", tone: "text-green bg-green-tint" },
  { key: "invalid", label: "Invalid rows", icon: "bi-exclamation-triangle", tone: "text-red-dark bg-red-wash" },
];

export default function RosterUpload() {
  const toast = useToast();
  const confirm = useConfirm();
  const fileInput = useRef(null);

  const [status, setStatus] = useState(null);
  const [statusError, setStatusError] = useState("");

  const [step, setStep] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const [file, setFile] = useState(null); // { name }
  const [sheet, setSheet] = useState(null);
  const [mapping, setMapping] = useState({});
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [openBucket, setOpenBucket] = useState(null);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState(null);
  const [validRows, setValidRows] = useState([]);

  const loadStatus = useCallback(async () => {
    setStatusError("");
    try {
      setStatus(await ssotFetch("/api/ssot/roster"));
    } catch (err) {
      setStatusError(err.message);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const reset = () => {
    setStep(0);
    setFile(null);
    setSheet(null);
    setMapping({});
    setPreview(null);
    setOpenBucket(null);
    setResult(null);
    setValidRows([]);
    if (fileInput.current) fileInput.current.value = "";
  };

  const handleFile = async (f) => {
    if (!f) return;
    const ext = f.name.toLowerCase().split(".").pop();
    if (!["csv", "xlsx", "xls"].includes(ext)) {
      toast.error("Use a .csv, .xlsx or .xls file.");
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      toast.error("That file is over 10 MB. Remove extra sheets or columns and try again.");
      return;
    }
    setReading(true);
    try {
      const s = await readSheet(f);
      if (!s.rows.length) throw new Error("The file has headers but no student rows.");
      if (s.rows.length > MAX_ROSTER_ROWS) throw new Error(`The file has ${nf(s.rows.length)} rows. The limit is ${nf(MAX_ROSTER_ROWS)}.`);
      setFile({ name: f.name });
      setSheet(s);
      setMapping(autoMapColumns(s.headers));
      setPreview(null);
      setResult(null);
      setStep(1);
    } catch (err) {
      toast.error(`Couldn't read that file. ${err.message}`);
    } finally {
      setReading(false);
    }
  };

  const allMapped = ROSTER_COLUMNS.every((c) => mapping[c.key] !== null && mapping[c.key] !== undefined);
  const dupMapped = (() => {
    const v = Object.values(mapping).filter((x) => x !== null && x !== undefined);
    return new Set(v).size !== v.length;
  })();

  const runPreview = async () => {
    const { valid, invalid } = validateRoster(mappedRows(sheet, mapping));
    setPreviewing(true);
    try {
      let server = {
        counts: {},
        new: [],
        updated: [],
        unchanged: [],
        deactivated: [],
        reactivated: [],
        invalid: [],
        activeCount: status?.activeCount ?? 0,
        largeDeactivation: false,
      };
      if (valid.length) {
        server = await ssotFetch("/api/ssot/roster/preview", { method: "POST", body: { rows: valid } });
      }
      const allInvalid = [...invalid, ...server.invalid].sort((a, b) => a.rowNumber - b.rowNumber);
      setValidRows(valid);
      setPreview({ ...server, invalid: allInvalid });
      setOpenBucket(null);
      setStep(2);
    } catch (err) {
      toast.error(`Couldn't build the preview. ${err.message}`);
    } finally {
      setPreviewing(false);
    }
  };

  const applyable = preview ? preview.new.length + preview.updated.length + preview.unchanged.length + preview.reactivated.length : 0;

  const runApply = async () => {
    const large = preview.largeDeactivation;
    const ok = await confirm({
      title: large ? `Deactivate ${nf(preview.deactivated.length)} students?` : "Apply this roster?",
      message: (
        <div className="flex flex-col gap-2">
          <span>
            {nf(preview.new.length)} new, {nf(preview.updated.length)} updated, {nf(preview.reactivated.length)} reactivated and{" "}
            <b>{nf(preview.deactivated.length)} deactivated</b>. {preview.invalid.length > 0 && `${nf(preview.invalid.length)} invalid rows are skipped. `}
            Every HSE app that reads HSE-SSOT sees the change right away.
          </span>
          {large && (
            <span className="font-semibold text-red-dark">
              That&apos;s more than 10% of the {nf(preview.activeCount)} active students. Make sure this is the full school roster, not one grade.
            </span>
          )}
        </div>
      ),
      confirmLabel: large ? "Yes, apply and deactivate" : "Apply roster",
      danger: large || preview.deactivated.length > 0,
    });
    if (!ok) return;

    setApplying(true);
    try {
      const res = await ssotFetch("/api/ssot/roster/apply", {
        method: "POST",
        body: { fileName: file?.name, rows: validRows, confirmLargeDeactivation: large },
      });
      setResult(res);
      setStep(3);
      toast.success("Roster applied.");
      loadStatus();
    } catch (err) {
      if (err.data?.needsConfirmation) {
        toast.error(`${err.message} The roster changed since the preview, so preview it again.`);
      } else {
        toast.error(`Couldn't apply the roster. ${err.message} Nothing was changed.`);
      }
    } finally {
      setApplying(false);
    }
  };

  const latest = status?.latest;
  const subtitle = statusError
    ? "Couldn't load the current roster."
    : !status
    ? "Loading…"
    : latest
    ? `${nf(status.activeCount)} active students · last uploaded ${formatDate(latest.uploadedAt)} by ${latest.uploadedBy}`
    : `${nf(status.activeCount)} active students · no roster uploaded yet`;

  return (
    <section id="roster" className="card scroll-mt-6 gap-[18px] p-7">
      <SectionHeader icon="bi-cloud-arrow-up-fill" title="Student roster" subtitle={subtitle}>
        {step > 0 && step < 3 && (
          <button type="button" className="btn-outline" onClick={reset}>
            <i className="bi bi-x-lg" aria-hidden="true" /> Start over
          </button>
        )}
      </SectionHeader>
      {statusError && <ErrorState message={statusError} onRetry={loadStatus} />}

      {/* Step 1: upload */}
      {step === 0 && (
        <div className="flex flex-wrap gap-5">
          <div
            className={`flex flex-[3_1_420px] flex-col items-center gap-2.5 rounded-[14px] border-2 border-dashed p-8 text-center transition-colors ${
              dragging ? "border-royal bg-tint" : "border-drop-line bg-drop-bg"
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
          >
            <i className="bi bi-file-earmark-spreadsheet text-[2.2rem] text-royal" aria-hidden="true" />
            <span className="text-[1.1rem] font-bold text-navy">Drop the new roster file here</span>
            <span className="text-[.88rem] text-muted">.csv, .xlsx or .xls. You check the columns and see every change before anything saves.</span>
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              id="roster-file"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <label htmlFor="roster-file" className="btn-primary mt-1.5 cursor-pointer rounded-[10px] px-[22px] py-[11px] text-[.92rem]">
              {reading ? (
                <>
                  <Spinner className="h-4 w-4 border-white/40 border-t-white" /> Reading…
                </>
              ) : (
                "Choose file"
              )}
            </label>
            <StepPills step={0} />
          </div>
          <div className="flex flex-[2_1_280px] flex-col gap-1">
            <span className="mb-1.5 font-bold text-navy">Recent uploads</span>
            {!status && !statusError ? (
              <LoadingState label="Loading uploads…" className="py-4" />
            ) : !status?.recent?.length ? (
              <span className="border-t border-divider py-2.5 text-[.85rem] text-muted">No uploads yet.</span>
            ) : (
              status.recent.map((u) => (
                <div key={u.id} className="flex flex-col gap-0.5 border-t border-divider py-2.5">
                  <span className="break-all text-[.88rem] font-semibold">{u.fileName}</span>
                  <span className="text-[.8rem] text-muted">
                    {formatDate(u.uploadedAt)} · {u.uploadedBy} · {nf(u.addedCount)} new, {nf(u.updatedCount)} updated,{" "}
                    {nf(u.deactivatedCount)} deactivated
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Step 2: match columns */}
      {step === 1 && sheet && (
        <div className="flex flex-col gap-4">
          <StepPills step={1} />
          <div
            className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-[.88rem] ${
              allMapped && !dupMapped ? "bg-green-tint text-green" : "bg-amber-tint text-amber"
            }`}
          >
            <i className={`bi ${allMapped && !dupMapped ? "bi-check-circle-fill" : "bi-exclamation-circle-fill"}`} aria-hidden="true" />
            <span>
              <b>{file?.name}</b> · {nf(sheet.rows.length)} rows.{" "}
              {allMapped && !dupMapped
                ? "Every column matched. Check the sample below, then preview."
                : dupMapped
                ? "Two fields point at the same column. Pick a different column for one of them."
                : "Some headers didn't match. Pick the right column for each field."}
            </span>
          </div>
          <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
            {ROSTER_COLUMNS.map((col) => (
              <label key={col.key} className="lbl">
                {col.header} *
                <select
                  className={`fld ${mapping[col.key] == null ? "border-real-red" : ""}`}
                  value={mapping[col.key] ?? ""}
                  onChange={(e) => setMapping((m) => ({ ...m, [col.key]: e.target.value === "" ? null : Number(e.target.value) }))}
                >
                  <option value="">Choose a column…</option>
                  {sheet.headers.map((h, i) => (
                    <option key={i} value={i}>
                      {h || `Column ${i + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[.85rem] font-bold text-navy">First rows, as they&apos;ll be read</span>
            <div className="overflow-auto rounded-xl border border-line">
              <table className="w-full border-collapse text-[.84rem]">
                <thead>
                  <tr>
                    <Th>Row</Th>
                    {ROSTER_COLUMNS.map((c) => (
                      <Th key={c.key}>{c.header}</Th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {mappedRows({ rows: sheet.rows.slice(0, 5) }, mapping).map((r) => (
                    <tr key={r.rowNumber}>
                      <Td className="text-muted">{r.rowNumber}</Td>
                      {ROSTER_COLUMNS.map((c) => {
                        const v = r[c.key];
                        if (!v) return <Td key={c.key}><span className="text-faint">blank</span></Td>;
                        const grade = c.key === "gradYear" && !/^\d{4}$/.test(String(v).trim()) ? parseGrade(v) : null;
                        return (
                          <Td key={c.key}>
                            {v}
                            {grade !== null && (
                              <span className="ml-1.5 text-muted" title="Grade converted to grad year">
                                <i className="bi bi-arrow-right text-faint" aria-label="becomes" /> {gradeToGradYear(grade)}
                              </span>
                            )}
                          </Td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn-outline" onClick={reset}>
              Choose a different file
            </button>
            <button type="button" className="btn-primary" disabled={!allMapped || dupMapped || previewing} onClick={runPreview}>
              {previewing ? "Comparing…" : "Preview changes"} <i className="bi bi-arrow-right" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: preview */}
      {step === 2 && preview && (
        <div className="flex flex-col gap-4">
          <StepPills step={2} />
          <span className="text-[.88rem] text-muted">
            Nothing has been saved yet. Open a count to see the students in it.
          </span>
          {preview.largeDeactivation && (
            <div className="flex items-start gap-3 rounded-xl border-2 border-real-red bg-red-wash px-4 py-3.5 text-red-dark" role="alert">
              <i className="bi bi-exclamation-triangle-fill mt-0.5 text-[1.2rem]" aria-hidden="true" />
              <div className="flex flex-col gap-0.5 text-[.9rem]">
                <b>
                  This would deactivate {nf(preview.deactivated.length)} of {nf(preview.activeCount)} active students (
                  {Math.round((preview.deactivated.length / Math.max(1, preview.activeCount)) * 100)}%).
                </b>
                <span>That usually means the file is only part of the school, like one grade. Make sure it&apos;s the full roster.</span>
              </div>
            </div>
          )}
          <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
            {BUCKETS.map((b) => {
              const n = preview[b.key].length;
              const open = openBucket === b.key;
              return (
                <button
                  key={b.key}
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenBucket(open ? null : b.key)}
                  className={`flex flex-col gap-1.5 rounded-[14px] border p-3.5 text-left transition-colors ${
                    open ? "border-royal ring-2 ring-royal/20" : "border-line hover:border-field"
                  }`}
                >
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${b.tone}`}>
                    <i className={`bi ${b.icon}`} aria-hidden="true" />
                  </span>
                  <span className="text-[1.5rem] font-bold leading-none text-navy">{nf(n)}</span>
                  <span className="flex items-center gap-1 text-[.8rem] font-semibold text-muted">
                    {b.label}
                    <i className={`bi ${open ? "bi-chevron-up" : "bi-chevron-down"} text-[.7rem]`} aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
          {openBucket && (
            <div className="flex flex-col gap-2">
              <span className="text-[.9rem] font-bold text-navy">{BUCKETS.find((b) => b.key === openBucket)?.label}</span>
              <StudentTable rows={preview[openBucket]} kind={openBucket} />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-divider pt-4">
            <span className="flex-grow text-[.85rem] text-muted">
              {applyable
                ? `${nf(applyable)} rows will be applied. Students are never deleted, only set to inactive.`
                : "There are no valid rows to apply. Fix the file and upload it again."}
            </span>
            <button type="button" className="btn-outline" onClick={() => setStep(1)}>
              <i className="bi bi-arrow-left" aria-hidden="true" /> Back to columns
            </button>
            <button type="button" className="btn-danger" disabled={!applyable || applying} onClick={runApply}>
              {applying ? "Applying…" : "Apply roster"}
            </button>
          </div>
        </div>
      )}

      {/* Step 4: result */}
      {step === 3 && result && (
        <div className="flex flex-col gap-4">
          <StepPills step={4} />
          <div className="flex items-start gap-3 rounded-xl bg-green-tint px-4 py-3.5 text-green">
            <i className="bi bi-check-circle-fill mt-0.5 text-[1.2rem]" aria-hidden="true" />
            <div className="flex flex-col gap-0.5 text-[.9rem]">
              <b>Roster applied from {result.upload?.fileName}.</b>
              <span>
                {nf(result.counts.new)} added, {nf(result.counts.updated)} updated, {nf(result.counts.reactivated)} reactivated,{" "}
                {nf(result.counts.unchanged)} unchanged and {nf(result.counts.deactivated)} deactivated.
                {result.counts.invalid > 0 && ` ${nf(result.counts.invalid)} invalid rows were skipped.`}
              </span>
            </div>
          </div>
          <button type="button" className="btn-secondary self-start" onClick={reset}>
            <i className="bi bi-arrow-repeat" aria-hidden="true" /> Done
          </button>
        </div>
      )}

      {/* Column guide (always visible) */}
      <div className="flex flex-col gap-3 border-t border-divider pt-[18px]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex-grow font-bold text-navy">Name your columns like this</span>
          <span className="text-[.8rem] text-muted">Header names aren&apos;t case sensitive. Extra columns are ignored.</span>
          <button type="button" onClick={downloadTemplate} className="text-[.85rem] font-semibold text-royal hover:text-real-red">
            <i className="bi bi-download" aria-hidden="true" /> Download template
          </button>
        </div>
        <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
          {ROSTER_COLUMNS.map((col) => (
            <div key={col.key} className="flex flex-col overflow-hidden rounded-xl border border-line">
              <span className="bg-royal px-3 py-[9px] font-mono text-[.88rem] font-bold text-white">{col.header}</span>
              <span className="break-all px-3 pb-0.5 pt-[9px] text-[.9rem] font-semibold">{col.example}</span>
              <span className="px-3 pb-2.5 text-[.76rem] text-muted">{col.rule}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
