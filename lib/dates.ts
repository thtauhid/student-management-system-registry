// Real-calendar-date validation for API inputs.
// `new Date("2026-02-31")` silently rolls over to Mar 3 in JS, so format
// regexes alone accept impossible dates. The UI's native date pickers can't
// produce them, but API callers can — reject them at the schema boundary.
// Accepts both "YYYY-MM-DD" and datetime strings starting with that date.

const DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;

export function isValidCalendarDate(value: string): boolean {
  const match = DATE_PREFIX.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
