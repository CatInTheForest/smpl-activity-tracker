/** Minutes in a full day. Upper bound for any single duration input. */
export const MAX_MINUTES_PER_DAY = 1440;

/** Coerce a possibly-invalid numeric input to a non-negative integer. */
function sanitizePart(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

export function toMinutes(hours: number, minutes: number): number {
  return sanitizePart(hours) * 60 + sanitizePart(minutes);
}

export function fromMinutes(total: number): { hours: number; minutes: number } {
  const safe = sanitizePart(total);
  return { hours: Math.floor(safe / 60), minutes: safe % 60 };
}

/** Human-readable duration: "1h 30m", "2h", "45m", "0m". */
export function formatDuration(total: number): string {
  const { hours, minutes } = fromMinutes(total);
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}
