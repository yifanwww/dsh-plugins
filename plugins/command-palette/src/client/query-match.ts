/**
 * Local text scoring shared by command search and the workspace picker.
 * Matching is case-, width- and diacritic-insensitive, requires every query
 * token to match one field, and never contacts the Host.
 */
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

/** Fold a query into its non-empty local-match tokens. */
export function queryTokens(query: string): readonly string[] {
  return foldText(query.trim())
    .split(/\s+/u)
    .filter((token) => token !== '');
}

/** Sum of the best tier per query token, or undefined when any token is unmatched. */
export function bestQueryTier(tokens: readonly string[], fields: readonly string[]): number | undefined {
  let score = 0;
  for (const token of tokens) {
    let best: number | undefined;
    for (const value of fields) {
      const tier = matchTier(token, foldText(value));
      if (tier !== undefined && (best === undefined || tier < best)) best = tier;
      if (best === 0) break;
    }
    if (best === undefined) return undefined;
    score += best;
  }
  return score;
}
