// Validation rules for HSE-SSOT, shared by the browser and the API routes.
// The server always re-validates; the browser uses the same rules for instant feedback.

export const STUDENT_EMAIL_DOMAIN = "@hsestudents.org";
export const SCHOOL_ADMIN_EMAIL_DOMAIN = "@hse.k12.in.us";
export const MAX_ROSTER_ROWS = 10000;
/** Warn strongly when an upload would deactivate more than this share of active students. */
export const LARGE_DEACTIVATION_SHARE = 0.1;

/** Roster columns, in template order. Header matching ignores case, spaces and punctuation. */
export const ROSTER_COLUMNS = [
  {
    key: "studentId",
    header: "Student ID",
    example: "418203",
    rule: "Required · 6 digits",
    aliases: ["studentid", "id", "studentnumber", "studentno", "stuid"],
  },
  { key: "fName", header: "First Name", example: "Toph", rule: "Required", aliases: ["firstname", "fname", "first", "givenname"] },
  { key: "lName", header: "Last Name", example: "Beifong", rule: "Required", aliases: ["lastname", "lname", "last", "surname", "familyname"] },
  {
    key: "email",
    header: "Email",
    example: "tbeifong@hsestudents.org",
    rule: `Required · must end in ${STUDENT_EMAIL_DOMAIN}`,
    aliases: ["email", "emailaddress", "studentemail", "schoolemail"],
  },
  {
    key: "gradYear",
    header: "Grad Year",
    example: "2029",
    rule: "Required · 4 digit year, or the current grade (like 9)",
    aliases: [
      "gradyear",
      "graduationyear",
      "grad",
      "classof",
      "class",
      "yog",
      "yearofgraduation",
      "grade",
      "gradelevel",
      "currentgrade",
      "grd",
    ],
  },
];

export const STUDENT_FIELD_LABELS = {
  studentId: "Student ID",
  fName: "First name",
  lName: "Last name",
  email: "Email",
  gradYear: "Grad year",
  active: "Active",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeHeader = (h) =>
  String(h ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** { studentId: columnIndex | null, ... } from a header row. */
export function autoMapColumns(headers) {
  const normalized = headers.map(normalizeHeader);
  const mapping = {};
  const used = new Set();
  for (const col of ROSTER_COLUMNS) {
    const idx = normalized.findIndex((h, i) => !used.has(i) && col.aliases.includes(h));
    mapping[col.key] = idx >= 0 ? idx : null;
    if (idx >= 0) used.add(idx);
  }
  return mapping;
}

export function gradYearRange(now = new Date()) {
  const y = now.getFullYear();
  return { min: y - 1, max: y + 6 };
}

const clean = (v) => String(v ?? "").trim();

/** The calendar year the current school year ends in (school years roll over on July 1). */
export function schoolYearEnd(now = new Date()) {
  return now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
}

const GRADE_WORDS = { k: 0, kindergarten: 0, freshman: 9, sophomore: 10, junior: 11, senior: 12 };

/**
 * Reads a grade level like "9", "09", "9th", "Grade 10", "Gr. 11", "Senior" or "K".
 * Returns the grade (0–12) or null if the value isn't a grade.
 */
export function parseGrade(raw) {
  const s = clean(raw).toLowerCase();
  if (s in GRADE_WORDS) return GRADE_WORDS[s];
  const m = s.match(/^(?:grade|gr\.?)?\s*(\d{1,2})(?:st|nd|rd|th)?(?:\s*grade)?$/);
  if (!m) return null;
  const g = Number(m[1]);
  return g >= 0 && g <= 12 ? g : null;
}

/** Converts a current grade level to the year that student graduates. */
export function gradeToGradYear(grade, now = new Date()) {
  return schoolYearEnd(now) + (12 - grade);
}

/**
 * Checks one student's fields. Returns { value, reasons } where value is normalized
 * (trimmed, email lowercased, gradYear a number).
 */
export function validateStudent(input, now = new Date()) {
  const reasons = [];
  const studentId = clean(input.studentId);
  const fName = clean(input.fName).replace(/\s+/g, " ");
  const lName = clean(input.lName).replace(/\s+/g, " ");
  const email = clean(input.email).toLowerCase();
  const gradRaw = clean(input.gradYear);

  if (!studentId) reasons.push("Student ID is blank");
  else if (!/^\d{6}$/.test(studentId)) reasons.push("Student ID must be 6 digits");

  if (!fName) reasons.push("First name is blank");
  else if (fName.length > 100) reasons.push("First name is too long");
  if (!lName) reasons.push("Last name is blank");
  else if (lName.length > 100) reasons.push("Last name is too long");

  if (!email) reasons.push("Email is blank");
  else if (!EMAIL_RE.test(email) || !email.endsWith(STUDENT_EMAIL_DOMAIN))
    reasons.push(`Email must end in ${STUDENT_EMAIL_DOMAIN}`);

  const { min, max } = gradYearRange(now);
  let gradYear = null;
  if (!gradRaw) reasons.push("Grad year is blank");
  else if (/^\d{4}$/.test(gradRaw)) {
    gradYear = Number(gradRaw);
    if (gradYear < min || gradYear > max) reasons.push(`Grad year must be between ${min} and ${max}`);
  } else {
    // Not a year: accept a current grade level and convert it.
    const grade = parseGrade(gradRaw);
    if (grade === null) reasons.push("Grad year must be a 4 digit year or a grade (like 9)");
    else {
      gradYear = gradeToGradYear(grade, now);
      if (gradYear < min || gradYear > max)
        reasons.push(`Grade ${grade} works out to grad year ${gradYear}, which is outside ${min}–${max}`);
    }
  }

  return { value: { studentId, fName, lName, email, gradYear }, reasons };
}

/**
 * Validates roster rows. rows: array of objects with the ROSTER_COLUMNS keys,
 * each carrying `rowNumber` (the spreadsheet row, for messages).
 * Duplicate IDs or emails make every row that shares them invalid.
 * Exports sometimes repeat a student with a parent's email: when rows match on everything
 * but the email and one has a student email, the rows without one are dropped.
 */
export function validateRoster(rows, now = new Date()) {
  const all = rows.map((r, i) => {
    const { value, reasons } = validateStudent(r, now);
    return { rowNumber: r.rowNumber ?? i + 2, value, raw: r, reasons: [...reasons] };
  });

  const sameStudent = (c) => [c.value.studentId, c.value.fName.toLowerCase(), c.value.lName.toLowerCase(), c.value.gradYear].join("|");
  const isStudentEmail = (c) => c.value.email.endsWith(STUDENT_EMAIL_DOMAIN);
  const hasStudentRow = new Set(all.filter(isStudentEmail).map(sameStudent));
  const checked = all.filter((c) => isStudentEmail(c) || !c.value.studentId || !hasStudentRow.has(sameStudent(c)));

  const count = (key) => {
    const m = new Map();
    for (const c of checked) {
      const v = c.value[key];
      if (v) m.set(v, (m.get(v) || 0) + 1);
    }
    return m;
  };
  const ids = count("studentId");
  const emails = count("email");
  for (const c of checked) {
    if (c.value.studentId && ids.get(c.value.studentId) > 1) c.reasons.push("Student ID appears more than once in the file");
    if (c.value.email && emails.get(c.value.email) > 1) c.reasons.push("Email appears more than once in the file");
  }

  const valid = [];
  const invalid = [];
  for (const c of checked) {
    if (c.reasons.length) invalid.push({ rowNumber: c.rowNumber, values: c.raw, reasons: c.reasons });
    else valid.push({ ...c.value, rowNumber: c.rowNumber });
  }
  return { valid, invalid };
}

/** Admin rows: every field required; school admins must use the district domain. */
export function validateAdmin(list, input) {
  const reasons = [];
  const id = clean(input.id);
  const fName = clean(input.fName).replace(/\s+/g, " ");
  const lName = clean(input.lName).replace(/\s+/g, " ");
  const email = clean(input.email).toLowerCase();

  if (list !== "school" && list !== "other") reasons.push("Unknown admin list");
  if (!id) reasons.push("ID is required");
  else if (id.length > 64) reasons.push("ID is too long");
  if (!fName) reasons.push("First name is required");
  if (!lName) reasons.push("Last name is required");
  if (!email) reasons.push("Email is required");
  else if (!EMAIL_RE.test(email)) reasons.push("Email doesn't look right");
  else if (list === "school" && !email.endsWith(SCHOOL_ADMIN_EMAIL_DOMAIN))
    reasons.push(`School admin emails must end in ${SCHOOL_ADMIN_EMAIL_DOMAIN}`);

  return { value: { id, fName, lName, email }, reasons };
}

/** CSV text for the roster template (headers only). */
export function rosterTemplateCsv() {
  return ROSTER_COLUMNS.map((c) => c.header).join(",") + "\r\n";
}
