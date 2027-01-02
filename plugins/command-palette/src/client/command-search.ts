/** Local ranking for palette commands; see `query-match.ts` for matching rules. */
import type { PaletteCommand } from './command-contracts.js';
import { bestTokenTier, queryTokens } from './query-match.js';

interface CommandMatch {
  readonly labelMisses: number;
  readonly score: number;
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

/** Filter and rank commands for one command-search query. */
export function filterCommands(commands: readonly PaletteCommand[], query: string): readonly PaletteCommand[] {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return commands;
  const matches: Array<{ command: PaletteCommand; index: number; match: CommandMatch }> = [];
  commands.forEach((command, index) => {
    const match = matchCommand(tokens, command);
    if (match === undefined) return;
    matches.push({ command, index, match });
  });
  matches.sort(
    (left, right) =>
      left.match.labelMisses - right.match.labelMisses ||
      left.match.score - right.match.score ||
      left.index - right.index,
  );
  return matches.map(({ command }) => command);
}
