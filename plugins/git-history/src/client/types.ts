import type { ComponentType } from 'react';
import type { Commit } from '../shared/view-memory.js';

export type { Commit, CommitRef, CommitRefKind } from '../shared/view-memory.js';

export type Translate = (key: string) => string;

export interface Settings {
  initialLoadSize: number;
  loadMoreSize: number;
}

export interface WorkspaceEntry {
  id: string;
  title: string;
  path: string;
  isGitRepo: boolean;
  root?: string;
}

export interface PluginState {
  settings: Settings;
  workspaces: WorkspaceEntry[];
}

export interface RefEntry {
  name: string;
  hash: string;
  current?: boolean;
  annotated?: boolean;
}

export interface RefsData {
  head: string | null;
  branches: RefEntry[];
  remotes: RefEntry[];
  tags: RefEntry[];
}

export interface CommitPage {
  workspace: { id: string; title: string; path: string };
  root: string | null;
  settings: Settings;
  limit: number;
  offset: number;
  hasMore: boolean;
  /** Commits reachable from the listed refs and HEAD; null when a host did not report it. */
  total: number | null;
  refs: RefsData;
  commits: Commit[];
}

export interface SlotRegistrationOptions {
  name: string;
  key?: string;
  id?: string;
  order?: number;
  locale?: string;
  label?: () => string;
}

export interface SlotProps {
  t?: Translate;
  size?: number;
}

export interface ClientContext {
  effect(effect: () => void | (() => void), label?: string): void;
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
    bind(namespace: string): Translate;
  };
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: ComponentType<SlotProps>): () => void;
  };
}
