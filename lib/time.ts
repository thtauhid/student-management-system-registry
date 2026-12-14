// Request-time clocks, centralised so render code calls one named helper
// instead of scattered Date.now() reads (pages here are dynamic per-request).

export function currentTime(): Date {
  return new Date();
}

export function isoToday(): string {
  return currentTime().toISOString().slice(0, 10);
}

export function isoDatePlusDays(days: number): string {
  return new Date(currentTime().getTime() + days * 86400000).toISOString().slice(0, 10);
}
