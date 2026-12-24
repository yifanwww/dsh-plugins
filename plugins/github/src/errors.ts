import { formatDateTime } from './format.js';
import { en } from './locales.js';
import type { ErrorPayload, Notice, Translate } from './types.js';

export function asObject(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function hasOwn(object: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function errorPayload(error: unknown): ErrorPayload {
  const record = asObject(error);
  return {
    code: typeof record.code === 'string' ? record.code : undefined,
    message: typeof record.message === 'string' ? record.message : undefined,
    invalid: Array.isArray(record.invalid)
      ? record.invalid.filter((value): value is string => typeof value === 'string')
      : undefined,
    status: typeof record.status === 'number' ? record.status : undefined,
    resetAt: typeof record.resetAt === 'string' ? record.resetAt : undefined,
  };
}

export function describeError(error: unknown, t: Translate): string {
  const info = errorPayload(error);
  const code = info.code ?? '';
  const key = `error.${code}`;
  if (code !== '' && hasOwn(en, key)) {
    if (code === 'invalid-repositories' && Array.isArray(info.invalid) && info.invalid.length > 0) {
      return `${t(key)} ${info.invalid.join(', ')}`;
    }
    if (code === 'rate-limited' && formatDateTime(info.resetAt) !== '') {
      return `${t(key)} ${t('rateLimitedUntil')} ${formatDateTime(info.resetAt)}`;
    }
    return t(key);
  }
  if (typeof info.message === 'string' && info.message.trim() !== '') return info.message;
  return t('error.internal');
}

export function errorNotice(error: unknown, tone: Notice['tone'] = 'error'): Notice {
  return { tone, ...errorPayload(error) };
}
