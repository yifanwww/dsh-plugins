import type { ComponentType } from 'react';

export type Translate = (key: string) => string;
export type ItemKind = 'issue' | 'pull';
export type ItemState = 'open' | 'closed' | 'merged';
export type ListState = 'open' | 'closed' | 'all';
export type Scope = 'all' | 'needs';
export type KindFilter = 'all' | ItemKind;

export type GhStatus = 'ready' | 'unauthenticated' | 'missing' | 'unavailable';

export interface GhState {
  status: GhStatus;
  message: string | null;
  signIn: string | null;
}

export interface PluginState {
  configured: boolean;
  repositories: string[];
  gh: GhState;
}

export interface ErrorPayload {
  code?: string;
  message?: string;
  invalid?: string[];
  status?: number;
  resetAt?: string;
}

export interface ApiProblem extends ErrorPayload {
  repo?: string;
}

export interface Notice {
  tone: 'error' | 'warn';
  repo?: string;
  code?: string;
  message?: string;
  invalid?: string[];
  status?: number;
  resetAt?: string;
}

export interface Label {
  name: string;
  color?: string;
}

export interface ItemSummary {
  key: string;
  repo: string;
  number: number;
  kind: ItemKind;
  state: ItemState;
  draft: boolean;
  title: string;
  author: string;
  labels: Label[];
  assignees: string[];
  comments: number;
  updatedAt: string | null;
  createdAt: string | null;
  url: string | null;
  needsMe: string[];
}

export interface DetailIssue extends ItemSummary {
  closedAt: string | null;
  body: string;
  bodyHtml: string | null;
}

export interface PullDetail {
  draft: boolean;
  merged: boolean;
  mergeableState: string | null;
  baseRef: string | null;
  headRef: string | null;
  commits: number | null;
  additions: number | null;
  deletions: number | null;
  changedFiles: number | null;
  requestedReviewers: string[];
}

export interface Comment {
  id?: number | string;
  author: string;
  createdAt: string | null;
  updatedAt: string | null;
  body: string;
  bodyHtml: string | null;
  url: string | null;
}

export interface DetailData {
  issue: DetailIssue;
  pull: PullDetail | null;
  comments: Comment[];
  commentsTotal: number;
  commentsLoaded: boolean;
  commentsTruncated: boolean;
  warnings: ApiProblem[];
}

export interface ListData {
  items: ItemSummary[];
  viewer: string | null;
  errors: ApiProblem[];
  warnings: ApiProblem[];
  truncated: boolean;
  fetchedAt: string | null;
}

export interface ListResponse {
  items?: ItemSummary[];
  viewer?: string | null;
  errors?: ApiProblem[];
  warnings?: ApiProblem[];
  truncated?: boolean;
  fetchedAt?: string | null;
}

export type DetailState =
  | { status: 'loading'; data: null; error: null }
  | { status: 'error'; data: null; error: unknown }
  | { status: 'ready'; data: DetailData; error: null };

export interface RepositoriesPayload {
  repositories: string[];
}

export interface SlotRegistrationOptions {
  name: string;
  key?: string;
  id?: string;
  order?: number;
  locale?: string;
  label?: () => string;
}

export interface ClientContext {
  effect(effect: () => void | (() => void), label?: string): void;
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
    bind(namespace: string): Translate;
  };
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: ComponentType<any>): () => void;
  };
}
