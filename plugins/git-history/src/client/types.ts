import type { ComponentType } from 'react';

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

export type CommitRefKind = 'branch' | 'remote' | 'tag';

export interface CommitRef {
  kind: CommitRefKind;
  name: string;
  current?: boolean;
}

export interface Commit {
  hash: string;
  parents: string[];
  authorName: string;
  authorEmail: string;
  authorDate: number;
  committerName: string;
  committerEmail: string;
  commitDate: number;
  subject: string;
  body: string;
  refs: CommitRef[];
  /** True for the commit `HEAD` resolves to, including a detached `HEAD`. */
  current?: boolean;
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

/** The Plugins settings page service that lets this plugin claim the page. */
export interface PluginSettingsService {
  contribute(): () => void;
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
  inject(
    names: readonly string[],
    callback: (scope: ClientContext & { pluginSettings: PluginSettingsService }) => void,
  ): () => void;
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
    bind(namespace: string): Translate;
  };
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: ComponentType<SlotProps>): () => void;
  };
  pluginSettings?: PluginSettingsService;
}
