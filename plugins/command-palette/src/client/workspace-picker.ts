/**
 * Workspace choices for the palette's second-step picker. Choices follow the
 * live Workspace list; labels keep the same path/ID disambiguation as the
 * former per-workspace commands, and filtering stays local.
 */
import { bestQueryTier, queryTokens } from './query-match.js';
import { workspaceDisplayLabel } from './session-search.js';

export interface WorkspacePickerSource {
  readonly workspaceId: string;
  readonly title: string;
  readonly path: string;
}

export interface WorkspacePickerChoice {
  readonly workspaceId: string;
  readonly title: string;
  readonly path: string;
}

/** Shortest trailing path segment run that tells same-titled workspaces apart, preserving separators. */
function distinguishingWorkspacePathSuffixes(
  workspaces: readonly { readonly id: string; readonly title: string; readonly path: string }[],
): ReadonlyMap<string, string> {
  const rows = workspaces.map((workspace) => ({
    ...workspace,
    parts: workspace.path.split(/([\\/])/),
  }));
  const suffix = (parts: readonly string[], count: number): string => parts.slice(-(2 * count - 1)).join('');
  const suffixes = new Map<string, string>();
  for (const row of rows) {
    const peers = rows.filter((other) => other !== row && other.title === row.title);
    if (peers.length === 0) continue;
    let count = 1;
    while (
      2 * count - 1 < row.parts.length &&
      (suffix(row.parts, count) === '' || peers.some((peer) => suffix(peer.parts, count) === suffix(row.parts, count)))
    ) {
      count += 1;
    }
    suffixes.set(row.id, suffix(row.parts, count));
  }
  return suffixes;
}

/** Build stable, disambiguated picker rows from the current Workspace snapshot. */
export function buildWorkspacePickerChoices(
  workspaces: readonly WorkspacePickerSource[],
  defaultWorkspaceLabel: string,
): readonly WorkspacePickerChoice[] {
  const targets: WorkspacePickerSource[] = [];
  const seen = new Set<string>();
  for (const workspace of workspaces) {
    if (workspace.workspaceId === '' || seen.has(workspace.workspaceId)) continue;
    seen.add(workspace.workspaceId);
    targets.push(workspace);
  }
  const labeled = targets.map((workspace) => ({
    workspace,
    label: workspaceDisplayLabel(workspace, defaultWorkspaceLabel) || workspace.workspaceId,
  }));
  const pathSuffixes = distinguishingWorkspacePathSuffixes(
    labeled.map(({ workspace, label }) => ({
      id: workspace.workspaceId,
      title: label,
      path: workspace.path,
    })),
  );
  const candidates = labeled.map(({ workspace, label }) => {
    const suffix = pathSuffixes.get(workspace.workspaceId);
    return {
      workspace,
      label,
      displayLabel: suffix === undefined || suffix === '' ? label : `${label} (${suffix})`,
    };
  });
  const displayLabelCounts = new Map<string, number>();
  for (const { displayLabel } of candidates) {
    displayLabelCounts.set(displayLabel, (displayLabelCounts.get(displayLabel) ?? 0) + 1);
  }
  return candidates.map(({ workspace, label, displayLabel }) => ({
    workspaceId: workspace.workspaceId,
    title: (displayLabelCounts.get(displayLabel) ?? 0) > 1 ? `${label} (${workspace.workspaceId})` : displayLabel,
    path: workspace.path,
  }));
}

/** Filter and rank workspace choices for the picker input. */
export function filterWorkspacePickerChoices(
  choices: readonly WorkspacePickerChoice[],
  query: string,
): readonly WorkspacePickerChoice[] {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return choices;
  const matches: Array<{ choice: WorkspacePickerChoice; index: number; score: number }> = [];
  choices.forEach((choice, index) => {
    const score = bestQueryTier(tokens, [choice.title, choice.path, choice.workspaceId]);
    if (score === undefined) return;
    matches.push({ choice, index, score });
  });
  matches.sort((left, right) => left.score - right.score || left.index - right.index);
  return matches.map(({ choice }) => choice);
}
