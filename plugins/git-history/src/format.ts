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

export function formatDateTime(value: unknown): string {
  const date = toDate(value);
  if (date === null) return '';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

/** Git timestamps are seconds since the epoch. */
export function formatCommitDate(seconds: unknown): string {
  return formatDateTime(seconds);
}

/** The shortened commit hash shown in the history, always eight hex digits. */
export function shortCommitHash(hash: string): string {
  return hash.slice(0, 8);
}
