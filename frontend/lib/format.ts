// UTC so the server render and the browser agree on the day
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-10-07" → "Oct 7, 2026" */
export function formatDate(isoDate: string) {
  return dateFormat.format(new Date(isoDate));
}

/** The message to show for a caught error */
export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

/** 1 → "1 student", 12 → "12 students" */
export function pluralize(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
