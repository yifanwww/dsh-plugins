/**
 * Local ranking for palette commands. Matching is case-, width- and
 * diacritic-insensitive, requires every query token to match, and never
 * contacts the Host.
 */
import type { PaletteCommand } from './command-registry.js';
import { foldText } from './session-search.js';

const WORD_SEPARATOR = /[^\p{L}\p{N}\p{M}_]+/u;

function isSubsequence(needle: string, haystack: string): boolean {
  let cursor = 0;
  for (const char of needle) {
    const at = haystack.indexOf(char, cursor);
    if (at === -1) return false;
    cursor = at + char.length;
  }
  return true;
}

function matchTier(token: string, field: string): number | undefined {
  if (field === '') return undefined;
  if (field === token) return 0;
  if (field.startsWith(token)) return 1;
  if (field.split(WORD_SEPARATOR).some((word) => word !== '' && word.startsWith(token))) return 2;
  if (field.includes(token)) return 3;
  if (isSubsequence(token, field)) return 4;
  return undefined;
}

function bestTier(token: string, command: PaletteCommand): number | undefined {
  let best: number | undefined;
  for (const value of [command.target, command.title, ...command.keywords, command.id]) {
    const tier = matchTier(token, foldText(value));
    if (tier !== undefined && (best === undefined || tier < best)) best = tier;
    if (best === 0) break;
  }
  return best;
}

/** Filter and rank commands for one command-search query. */
export function filterCommands(commands: readonly PaletteCommand[], query: string): readonly PaletteCommand[] {
  const tokens = foldText(query.trim())
    .split(/\s+/u)
    .filter((token) => token !== '');
  if (tokens.length === 0) return commands;
  const matches: Array<{ command: PaletteCommand; index: number; score: number }> = [];
  commands.forEach((command, index) => {
    let score = 0;
    for (const token of tokens) {
      const tier = bestTier(token, command);
      if (tier === undefined) return;
      score += tier;
    }
    matches.push({ command, index, score });
  });
  matches.sort((left, right) => left.score - right.score || left.index - right.index);
  return matches.map(({ command }) => command);
}
