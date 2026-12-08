// UI labels for stored schedule values. Stored values never change:
//   Schedules.Type: "Royal" | "Gray"
//   DayCache.dayType: "Blue" | "Gray" | "Special" | "OffDay" | "Weekend"

export function scheduleTypeLabel(type) {
  if (type === "Royal") return "Blue Day";
  if (type === "Gray") return "Gray Day";
  return type;
}

export function dayTypeLabel(dayType) {
  switch (dayType) {
    case "Blue":
      return "Blue";
    case "Gray":
      return "Gray";
    case "Special":
      return "Special";
    case "OffDay":
      return "Off Day";
    case "Weekend":
      return "Weekend";
    default:
      return dayType || "";
  }
}

/** Reads a JSON error message from a failed response, falling back to the status. */
export async function responseMessage(res) {
  try {
    const data = await res.json();
    return data?.message || `Request failed with status ${res.status}`;
  } catch {
    return `Request failed with status ${res.status}`;
  }
}
