/** Local ranking for palette commands; see `query-match.ts` for matching rules. */
import type { PaletteCommand } from './command-registry.js';
import { bestQueryTier, queryTokens } from './query-match.js';

/** Filter and rank commands for one command-search query. */
export function filterCommands(commands: readonly PaletteCommand[], query: string): readonly PaletteCommand[] {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return commands;
  const matches: Array<{ command: PaletteCommand; index: number; score: number }> = [];
  commands.forEach((command, index) => {
    const score = bestQueryTier(tokens, [command.target, command.title, ...command.keywords, command.id]);
    if (score === undefined) return;
    matches.push({ command, index, score });
  });
  matches.sort((left, right) => left.score - right.score || left.index - right.index);
  return matches.map(({ command }) => command);
}
