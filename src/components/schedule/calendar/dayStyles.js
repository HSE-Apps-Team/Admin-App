// Calendar day-type colors (fill / text / border) from design/mockups/README.md.
// Keys are the stored DayCache values.
export const DAY_TYPES = {
  Blue: { label: "Blue", bg: "#DCE7F7", fg: "#164998", bd: "#9DB4D8" },
  Gray: { label: "Gray", bg: "#E6E7EA", fg: "#3C4556", bd: "#B9BDC4" },
  Special: { label: "Special", bg: "#DDF1E2", fg: "#1E6B35", bd: "#8FCB9F" },
  OffDay: { label: "Off Day", bg: "#FCE0E5", fg: "#B00D28", bd: "#EFA3B0" },
  Weekend: { label: "Weekend", bg: "#FFFFFF", fg: "#94989D", bd: "#E3E6EB" },
};

// Case-insensitive lookup, like the old Day component.
export function dayTypeStyle(dayType) {
  if (typeof dayType !== "string") return null;
  const key = Object.keys(DAY_TYPES).find((k) => k.toLowerCase() === dayType.toLowerCase());
  return key ? DAY_TYPES[key] : null;
}

// Readable text (dark or white) on a hex background. Same formula as the old EventEditor.
export function getContrastYIQ(hexcolor) {
  if (typeof hexcolor !== "string" || !hexcolor.startsWith("#")) return "#fff";
  let hex = hexcolor.replace("#", "");
  if (hex.length === 3)
    hex = hex
      .split("")
      .map((x) => x + x)
      .join("");
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 128 ? "#222" : "#fff";
}
