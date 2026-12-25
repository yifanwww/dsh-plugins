import type { CommitRef } from './types.js';

/**
 * A commit reference as the history view shows it. A local branch may carry
 * the names of remote branches that point at the same commit.
 */
export interface DisplayCommitRef extends CommitRef {
  /** Remote names whose same-named branch points at this commit, in ref order. */
  remotes?: string[];
}

/**
 * Fold matching remote-tracking branches into their local branch label.
 *
 * All refs passed here belong to one commit. A remote branch corresponds to a
 * local branch when its name after the remote's first `/` equals the local
 * branch name (for example `origin/feature/theme` matches `feature/theme`).
 * The merged label keeps the remote name, since the branch name is already
 * shown. Remote branches without a local counterpart stay separate.
 */
export function mergeCommitRefs(refs: readonly CommitRef[]): DisplayCommitRef[] {
  const localBranches = new Set<string>();
  for (const ref of refs) {
    if (ref.kind === 'branch') localBranches.add(ref.name);
  }

  const remotesByBranch = new Map<string, string[]>();
  const matchedRemotes = new Set<string>();
  for (const ref of refs) {
    if (ref.kind !== 'remote') continue;
    const separator = ref.name.indexOf('/');
    if (separator <= 0 || separator === ref.name.length - 1) continue;
    const branch = ref.name.slice(separator + 1);
    if (!localBranches.has(branch)) continue;
    const remote = ref.name.slice(0, separator);
    const remotes = remotesByBranch.get(branch);
    if (remotes === undefined) remotesByBranch.set(branch, [remote]);
    else if (!remotes.includes(remote)) remotes.push(remote);
    matchedRemotes.add(ref.name);
  }

  const merged: DisplayCommitRef[] = [];
  for (const ref of refs) {
    if (ref.kind === 'remote' && matchedRemotes.has(ref.name)) continue;
    const remotes = ref.kind === 'branch' ? remotesByBranch.get(ref.name) : undefined;
    if (remotes !== undefined && remotes.length > 0) merged.push({ ...ref, remotes });
    else merged.push({ ...ref });
  }
  return merged;
}
