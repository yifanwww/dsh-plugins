/** The message of a thrown value, matching `String(error?.message ?? error)`. */
export function errorMessage(error: unknown): string {
  const record = error !== null && typeof error === 'object' ? (error as { message?: unknown }) : undefined;
  return String(record?.message ?? error);
}
