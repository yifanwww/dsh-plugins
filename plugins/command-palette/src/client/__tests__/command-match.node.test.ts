import { describe, expect, test } from 'vitest';
import { matchCommandText } from '../command-match.js';
import { rangesToSegments } from '../highlight.js';

function marked(text: string, query: string): readonly string[] | null {
  const ranges = matchCommandText(text, query);
  if (ranges === undefined) return null;
  return rangesToSegments(text, ranges)
    .filter((segment) => segment.marked)
    .map((segment) => segment.text);
}

describe('command text matching', () => {
  test('prefers a contiguous whole-query match and highlights it once', () => {
    expect(marked('Git Graph: View Git Graph (git log)', 'git l')).toEqual(['git', 'l']);
    expect(marked('Go to GitHub', 'git')).toEqual(['Git']);
    expect(marked('Add workspace', 'a')).toEqual(['A']);
    expect(marked('Go to Git History', 'git h')).toEqual(['Git', 'H']);
    expect(marked('New session', 'new  session')).toEqual(['New', 'session']);
    expect(marked('New session', 'new\tsession')).toEqual(['New', 'session']);
  });

  test('matches every query character in order and never reuses or combines fields', () => {
    expect(marked('Add workspace', 'a w')).toEqual(['A', 'w']);
    expect(marked('Add workspace', 'aw')).toEqual(['A', 'w']);
    expect(marked('New terminal', 'a w')).toBeNull();
    expect(marked('Change theme', 'a w')).toBeNull();
  });

  test('matches ordered word-start sequences and keeps query order significant', () => {
    expect(marked('Git Graph: View Git Graph (git log)', 'ggg')).toEqual(['G', 'G', 'G']);
    expect(marked('Git Graph: Add Git Repository...', 'gitga')).toEqual(['Git', 'G', 'A']);
    expect(marked('Git: Create Tag...', 'gitga')).toBeNull();
    expect(marked('Git Graph: Add Git Repository...', 'gitag')).toEqual(['Git', 'A', 'G']);
    expect(marked('Git: Create Tag...', 'gitag')).toEqual(['Gi', 'Tag']);
  });

  test('maps folded matches back onto accented and full-width displayed characters', () => {
    expect(marked('Café notes', 'cafe')).toEqual(['Café']);
    expect(marked('Ａｌｐｈａ notes', 'alpha')).toEqual(['Ａｌｐｈａ']);
  });
});
