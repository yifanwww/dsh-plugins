import { asObject } from './errors.js';
import type { PluginState } from './types.js';

export function normalizeState(body: unknown): PluginState {
  const record = asObject(body);
  const gh = asObject(record.gh);
  const status = gh.status;
  return {
    configured: record.configured === true,
    repositories: Array.isArray(record.repositories)
      ? record.repositories.filter((repository): repository is string => typeof repository === 'string')
      : [],
    gh: {
      status:
        status === 'ready' || status === 'unauthenticated' || status === 'missing' || status === 'unavailable'
          ? status
          : 'unavailable',
      message: typeof gh.message === 'string' ? gh.message : null,
      signIn: typeof gh.signIn === 'string' ? gh.signIn : null,
    },
  };
}

const TIMEOUT_AVAILABLE = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function';

class RequestError extends Error {
  code?: string;
  invalid?: string[];
  status?: number;
  resetAt?: string;
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      cache: 'no-store',
      ...(TIMEOUT_AVAILABLE ? { signal: AbortSignal.timeout(300000) } : {}),
      ...init,
      headers: {
        accept: 'application/json',
        ...(init?.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(init?.headers as Record<string, string> | undefined),
      },
    });
  } catch (error) {
    const details = asObject(error);
    const wrapped = new RequestError(String(details.message ?? error));
    wrapped.code = details.name === 'TimeoutError' || details.name === 'AbortError' ? 'timeout' : 'network';
    throw wrapped;
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const record = asObject(body);
  if (body === null || record.ok !== true) {
    const info = asObject(record.error);
    const error = new RequestError(
      typeof info.message === 'string' && info.message !== '' ? info.message : `HTTP ${response.status}`,
    );
    if (typeof info.code === 'string') error.code = info.code;
    if (Array.isArray(info.invalid)) {
      error.invalid = info.invalid.filter((value): value is string => typeof value === 'string');
    }
    if (typeof info.status === 'number') error.status = info.status;
    if (typeof info.resetAt === 'string') error.resetAt = info.resetAt;
    throw error;
  }
  return body as T;
}
