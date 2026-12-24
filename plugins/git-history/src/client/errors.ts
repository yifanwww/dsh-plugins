import { en } from './locales.js';
import type { Translate } from './types.js';

export interface ErrorPayload {
  code?: string;
  message?: string;
  status?: number;
}

/** An error thrown by apiRequest or by the settings form's own validation. */
export class RequestError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = 'RequestError';
    this.code = code;
    this.status = status;
  }
}

export function asObject(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function errorPayload(error: unknown): ErrorPayload {
  const record = asObject(error);
  return {
    code: typeof record.code === 'string' ? record.code : undefined,
    message: typeof record.message === 'string' ? record.message : undefined,
    status: typeof record.status === 'number' ? record.status : undefined,
  };
}

/**
 * Turn an error into localized UI copy. Git failures keep the Host's
 * credential-scrubbed diagnostic because it says what went wrong.
 */
export function describeError(error: unknown, t: Translate): string {
  const info = errorPayload(error);
  const code = info.code ?? '';
  const key = `error.${code}`;
  if (code !== '' && Object.hasOwn(en, key)) {
    if (code === 'git-failed' && typeof info.message === 'string' && info.message.trim() !== '') {
      return info.message;
    }
    return t(key);
  }
  if (typeof info.message === 'string' && info.message.trim() !== '') return info.message;
  return t('error.internal');
}
