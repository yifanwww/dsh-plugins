/** Local matching and ordering for palette commands; see `command-match.ts` for matching rules. */
import { matchCommandText } from './command-match.js';
import type { PaletteCommand } from './command-contracts.js';
import { queryTokens } from './query-match.js';
import type { SessionSearchHighlightSpan } from './types.js';

interface CommandMatch {
  readonly nameMatched: boolean;
  readonly highlights: readonly SessionSearchHighlightSpan[];
}

export type CommandSearchResultGroup = 'recent' | 'other' | 'similar';

export interface CommandSearchResult {
  readonly command: PaletteCommand;
  /** Visual group: recent matches, action-name matches and keyword-only similar matches. */
  readonly group: CommandSearchResultGroup;
  /** Ranges to highlight in the displayed title; keyword-only matches are empty. */
  readonly highlights: readonly SessionSearchHighlightSpan[];
}

/**
 * Match the whole query against the displayed title first, then against each
 * keyword and id. The whole query must fit one field; title and keyword fields
 * are not combined. A title match is an action-name match; keyword-only matches
 * are similar, unless they are recent.
 */
function matchCommand(query: string, command: PaletteCommand): CommandMatch | undefined {
  const titleHighlights = matchCommandText(command.title, query);
  if (titleHighlights !== undefined) {
    return { nameMatched: true, highlights: titleHighlights };
  }
  for (const field of [...command.keywords, command.id]) {
    if (matchCommandText(field, query) !== undefined) {
      return { nameMatched: false, highlights: [] };
    }
  }
  return undefined;
}

interface IndexedCommand {
  readonly command: PaletteCommand;
  readonly index: number;
}

interface MatchedCommand extends IndexedCommand {
  readonly match: CommandMatch;
}

function compareCommandsByTitle(left: IndexedCommand, right: IndexedCommand): number {
  return left.command.title.localeCompare(right.command.title) || left.index - right.index;
}

function matchCommands(query: string, commands: readonly PaletteCommand[]): MatchedCommand[] {
  const matches: MatchedCommand[] = [];
  commands.forEach((command, index) => {
    const match = matchCommand(query, command);
    if (match !== undefined) matches.push({ command, index, match });
  });
  return matches;
}

/**
 * Filter command search and classify results into recent, action-name and
 * keyword-only similar groups. Matching recently used title matches lead in
 * recency order (newest first); remaining title matches form Other commands in
 * alphabetical displayed-title order, and keyword/id-only matches form Similar
 * commands alphabetically even when they are in recent history. With an empty
 * query, there are no similar matches and the non-recent commands are ordered
 * alphabetically.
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
      recent.push({ command, group: 'recent', highlights: [] });
    }
    return [
      ...recent,
      ...commands
        .map((command, index): IndexedCommand => ({ command, index }))
        .filter(({ command }) => !recentCommands.has(command))
        .sort(compareCommandsByTitle)
        .map(({ command }): CommandSearchResult => ({ command, group: 'other', highlights: [] })),
    ];
  }

  const matches = matchCommands(query, commands);
  const recent: CommandSearchResult[] = [];
  const pulled = new Set<MatchedCommand>();
  const seenIds = new Set<string>();
  for (const id of recentIds) {
    if (seenIds.has(id)) continue;
    const entry = matches.find(
      (candidate) => candidate.command.id === id && candidate.match.nameMatched && !pulled.has(candidate),
    );
    if (entry === undefined) continue;
    seenIds.add(id);
    pulled.add(entry);
    recent.push({ command: entry.command, group: 'recent', highlights: entry.match.highlights });
  }
  const rest = matches.filter((entry) => !pulled.has(entry));
  rest.sort(compareCommandsByTitle);
  return [
    ...recent,
    ...rest
      .filter((entry) => entry.match.nameMatched)
      .map(({ command, match }): CommandSearchResult => ({
        command,
        group: 'other',
        highlights: match.highlights,
      })),
    ...rest
      .filter((entry) => !entry.match.nameMatched)
      .map(({ command }): CommandSearchResult => ({ command, group: 'similar', highlights: [] })),
  ];
}

/**
 * Filter and order commands for one command-search query. Omitting history
 * preserves the search-only ordering used by callers without recent state.
 */
export function filterCommands(
  commands: readonly PaletteCommand[],
  query: string,
  recentIds: readonly string[] = [],
): readonly PaletteCommand[] {
  if (recentIds.length === 0 && queryTokens(query).length === 0) return commands;
  return searchCommands(commands, query, recentIds).map(({ command }) => command);
}
