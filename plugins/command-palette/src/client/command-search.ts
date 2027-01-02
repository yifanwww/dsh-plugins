/** Local ranking for palette commands; see `query-match.ts` for matching rules. */
import type { PaletteCommand } from './command-contracts.js';
import { bestTokenTier, queryTokens } from './query-match.js';

interface CommandMatch {
  readonly labelMisses: number;
  readonly score: number;
}

export interface CommandSearchResult {
  readonly command: PaletteCommand;
  /** The command is in recent history and leads the non-recent matches. */
  readonly recent: boolean;
}

/**
 * Match each token against the command's displayed label first, then fall back
 * to keywords and its id. Tokens that match the label always outrank
 * keyword-only matches, including when both fields match at the same tier.
 */
function matchCommand(tokens: readonly string[], command: PaletteCommand): CommandMatch | undefined {
  const labelFields = [command.target, command.title];
  const keywordFields = [...command.keywords, command.id];
  let labelMisses = 0;
  let score = 0;
  for (const token of tokens) {
    const labelTier = bestTokenTier(token, labelFields);
    if (labelTier !== undefined) {
      score += labelTier;
      continue;
    }
    const keywordTier = bestTokenTier(token, keywordFields);
    if (keywordTier === undefined) return undefined;
    labelMisses += 1;
    score += keywordTier;
  }
  return { labelMisses, score };
}

interface MatchedCommand {
  readonly command: PaletteCommand;
  readonly index: number;
  readonly match: CommandMatch;
}

function compareMatches(left: MatchedCommand, right: MatchedCommand): number {
  return (
    left.match.labelMisses - right.match.labelMisses || left.match.score - right.match.score || left.index - right.index
  );
}

function matchCommands(tokens: readonly string[], commands: readonly PaletteCommand[]): MatchedCommand[] {
  const matches: MatchedCommand[] = [];
  commands.forEach((command, index) => {
    const match = matchCommand(tokens, command);
    if (match !== undefined) matches.push({ command, index, match });
  });
  return matches;
}

/**
 * Filter command search and mark which results come from recent history.
 * Matching recently used commands lead in recency order (newest first); the
 * remaining matches keep the relevance order described above. With an empty
 * query, the remaining commands keep their live registry order.
 */
export function searchCommands(
  commands: readonly PaletteCommand[],
  query: string,
  recentIds: readonly string[] = [],
): readonly CommandSearchResult[] {
  const tokens = queryTokens(query);
  if (tokens.length === 0) {
    const recent: CommandSearchResult[] = [];
    const recentCommands = new Set<PaletteCommand>();
    const seenIds = new Set<string>();
    for (const id of recentIds) {
      if (seenIds.has(id)) continue;
      const command = commands.find((candidate) => candidate.id === id);
      if (command === undefined) continue;
      seenIds.add(id);
      recentCommands.add(command);
      recent.push({ command, recent: true });
    }
    return [
      ...recent,
      ...commands.filter((command) => !recentCommands.has(command)).map((command) => ({ command, recent: false })),
    ];
  }

  const matches = matchCommands(tokens, commands);
  const recent: CommandSearchResult[] = [];
  const pulled = new Set<MatchedCommand>();
  const seenIds = new Set<string>();
  for (const id of recentIds) {
    if (seenIds.has(id)) continue;
    const entry = matches.find((candidate) => candidate.command.id === id && !pulled.has(candidate));
    if (entry === undefined) continue;
    seenIds.add(id);
    pulled.add(entry);
    recent.push({ command: entry.command, recent: true });
  }
  const rest = matches.filter((entry) => !pulled.has(entry));
  rest.sort(compareMatches);
  return [...recent, ...rest.map(({ command }) => ({ command, recent: false }))];
}

/**
 * Filter and rank commands for one command-search query. Omitting history
 * preserves the relevance-only ordering used by callers without recent state.
 */
export function filterCommands(
  commands: readonly PaletteCommand[],
  query: string,
  recentIds: readonly string[] = [],
): readonly PaletteCommand[] {
  if (recentIds.length === 0 && queryTokens(query).length === 0) return commands;
  return searchCommands(commands, query, recentIds).map(({ command }) => command);
}
