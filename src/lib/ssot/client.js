// Browser helpers for the /api/ssot routes.

export class ApiError extends Error {
  constructor(status, message, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

/** fetch + JSON with readable errors. */
export async function ssotFetch(url, { method = "GET", body } = {}) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Couldn't reach the server. Check your connection and try again.");
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    // not JSON
  }
  if (!res.ok) {
    throw new ApiError(res.status, data?.message || `Request failed with status ${res.status}`, data);
  }
  return data;
}

export function formatDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export const nf = (n) => Number(n || 0).toLocaleString("en-US");

export function initialsOf(fName, lName) {
  return (((fName || "").trim()[0] || "") + ((lName || "").trim()[0] || "")).toUpperCase() || "?";
}

const FIELD_LABELS = {
  fName: "First name",
  f_name: "First name",
  lName: "Last name",
  l_name: "Last name",
  email: "Email",
  gradYear: "Grad year",
  grad_year: "Grad year",
  active: "Status",
};

const showValue = (field, v) => {
  if (v === null || v === undefined || v === "") return "(blank)";
  if (field === "active") return v ? "Active" : "Inactive";
  return String(v);
};

export const ACTION_STYLES = {
  manual_add: { label: "Added manually", icon: "bi-person-plus", bg: "#EAF1F8", fg: "#164998" },
  reactivate: { label: "Reactivated", icon: "bi-arrow-repeat", bg: "#E6F4EA", fg: "#1E6B35" },
  correction: { label: "Edited", icon: "bi-pencil", bg: "#FFF4DC", fg: "#8A5A00" },
};

export const OUTCOME_STYLES = {
  approved: { label: "Approved", bg: "#E6F4EA", fg: "#1E6B35", icon: "bi-check2" },
  edited: { label: "Edited", bg: "#FFF4DC", fg: "#8A5A00", icon: "bi-pencil" },
  reverted: { label: "Undone", bg: "#FCE8EB", fg: "#B00D28", icon: "bi-arrow-counterclockwise" },
};

/** Old -> new pairs to show for a change row. */
export function changePairs(change) {
  if (change.action === "manual_add") {
    const year = change.details?.grad_year?.[1] ?? change.details?.gradYear?.[1] ?? change.student?.gradYear;
    return [{ label: "", old: "Not on list", new: year ? `Class of ${year}` : "Added" }];
  }
  if (change.action === "reactivate") {
    return [{ label: "", old: "Inactive", new: "Active" }];
  }
  const details = change.details && typeof change.details === "object" ? change.details : {};
  const pairs = Object.entries(details)
    .filter(([, pair]) => Array.isArray(pair))
    .map(([field, [o, n]]) => ({
      label: FIELD_LABELS[field] || field,
      old: showValue(field, o),
      new: showValue(field, n),
    }));
  return pairs.length ? pairs : [{ label: "", old: "—", new: "—" }];
}
