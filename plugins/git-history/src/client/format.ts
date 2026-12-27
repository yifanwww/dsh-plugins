function toDate(value: unknown): Date | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(value * 1000);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value === 'string' && value !== '') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

function formatDate(date: Date, includeTimeZone: boolean): string {
  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  };
  if (includeTimeZone) options.timeZoneName = 'short';
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

export function formatDateTime(value: unknown): string {
  const date = toDate(value);
  if (date === null) return '';
  return formatDate(date, false);
}

/** Git timestamps are seconds since the epoch. */
export function formatCommitDate(seconds: unknown): string {
  return formatDateTime(seconds);
}

/** Expanded commit details show the local time zone with each date. */
export function formatCommitDateWithTimeZone(seconds: unknown): string {
  const date = toDate(seconds);
  if (date === null) return '';
  return formatDate(date, true);
}

/** The shortened commit hash shown in the history, always eight hex digits. */
export function shortCommitHash(hash: string): string {
  return hash.slice(0, 8);
}
