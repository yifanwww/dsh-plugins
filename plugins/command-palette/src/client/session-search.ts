/**
 * Local session metadata matching and merging with Host full-text search hits.
 *
 * The local half mirrors the sidebar's ranking intent without depending on its
 * private search module: literal title/workspace/ID matches lead, Host content
 * hits follow, then partial-word and fuzzy metadata matches. Every result is
 * deduplicated by session id and blank or archived sessions are never included.
 */
import type {
  SessionId,
  SessionListState,
  SessionSearchItem,
  SessionSummary,
  WorkspaceView,
  WorkspaceSnapshot,
} from './types.js';

/** `session.searchStream` wire bound, measured in UTF-16 code units. */
export const SEARCH_QUERY_MAX_CODE_UNITS = 500;

/** Rows revealed per group page before the user asks for more. */
export const RESULT_PAGE_SIZE = 20;

const WORD_CHAR = /[\p{L}\p{N}\p{M}_]/u;
const PHRASE_GAP = 3;
const PRINTABLE_ASCII = /^[\x20-\x7e]*$/;
const DIACRITIC = /[\u0300-\u036f]/gu;
const STROKED: Readonly<Record<string, string>> = {
  ø: 'o',
  Ø: 'O',
  ł: 'l',
  Ł: 'L',
  đ: 'd',
  Đ: 'D',
  ð: 'd',
  Ð: 'D',
  ı: 'i',
  ħ: 'h',
  Ħ: 'H',
  ŧ: 't',
  Ŧ: 'T',
};
const STROKED_CHAR = /[øØłŁđĐðÐıħĦŧŦ]/gu;
const UPPER = /\p{Lu}/u;
const LOWER = /\p{Ll}/u;
/** Scripts written without spaces between words; each character starts a word. */
const UNSPACED = /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Hang}]/u;

function codePointAt(text: string, index: number): string {
  return String.fromCodePoint(text.codePointAt(index) as number);
}

function codePointBefore(text: string, index: number): string {
  const low = text.charCodeAt(index - 1);
  const start = low >= 0xdc00 && low <= 0xdfff && index >= 2 ? index - 2 : index - 1;
  return codePointAt(text, start);
}

function wordStart(text: string, index: number): boolean {
  if (index === 0) return true;
  const char = codePointAt(text, index);
  const previous = codePointBefore(text, index);
  return !WORD_CHAR.test(previous) || UNSPACED.test(char) || (UPPER.test(char) && LOWER.test(previous));
}

/** Width- and diacritic-insensitive form that keeps case, so camel-case humps survive. */
function strip(value: string): string {
  if (PRINTABLE_ASCII.test(value)) return value;
  return value
    .normalize('NFKD')
    .replace(DIACRITIC, '')
    .normalize('NFKC')
    .replace(STROKED_CHAR, (char) => STROKED[char] as string);
}

/** Case-, width- and diacritic-insensitive form used for matching and classification. */
export function foldText(value: string): string {
  return strip(value).toLowerCase();
}

/** Keep controlled input and the Host request inside the wire contract. */
export function sanitizeSearchQuery(value: string): string {
  const withoutNul = value.replaceAll('\0', '');
  if (withoutNul.length <= SEARCH_QUERY_MAX_CODE_UNITS) return withoutNul;
  let end = SEARCH_QUERY_MAX_CODE_UNITS;
  const last = withoutNul.charCodeAt(end - 1);
  const next = withoutNul.charCodeAt(end);
  if (last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) end -= 1;
  return withoutNul.slice(0, end);
}

/** Normalize the query at the Host boundary: no NULs, no surrounding whitespace, max 500 units. */
export function normalizeSearchQuery(value: string): string {
  return sanitizeSearchQuery(value).trim();
}

/** Final non-empty segment of a POSIX or Windows path. */
export function workspaceLabelFromPath(path: string | undefined): string {
  if (path === undefined || path === '') return '';
  const trimmed = path.replace(/[/\\]+$/u, '');
  const separator = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'));
  return trimmed.slice(separator + 1);
}

export interface SessionMetadataEntry {
  readonly id: SessionId;
  readonly title: string;
  readonly workspace: string;
}

export interface SessionMetadataIndex {
  readonly entries: readonly SessionMetadataEntry[];
  readonly byId: ReadonlyMap<SessionId, SessionMetadataEntry>;
}

function sessionTitle(summary: SessionSummary): string {
  return summary.blank ? '' : (summary.title?.trim() ?? '');
}

/** Display label for one Workspace, localizing the automatic default title and falling back to its folder name. */
export function workspaceDisplayLabel(
  workspace: Pick<WorkspaceView, 'title' | 'path'>,
  defaultWorkspaceLabel: string,
): string {
  const stored = workspace.title.trim() !== '' ? workspace.title : workspaceLabelFromPath(workspace.path);
  return stored === 'default-workspace' ? defaultWorkspaceLabel : stored;
}

function workspaceLabels(workspaces: readonly WorkspaceView[], defaultWorkspaceLabel: string): Map<SessionId, string> {
  const labels = new Map<SessionId, string>();
  for (const workspace of workspaces) {
    const label = workspaceDisplayLabel(workspace, defaultWorkspaceLabel);
    for (const sessionId of workspace.sessionIds) {
      if (!labels.has(sessionId)) labels.set(sessionId, label);
    }
  }
  return labels;
}

function isSearchableSession(summary: SessionSummary, archived: ReadonlySet<SessionId>): boolean {
  if (summary.blank || archived.has(summary.id)) return false;
  return summary.origin !== 'subagent' && summary.origin !== 'side';
}

/**
 * Build the local metadata authority for the palette from the session list and
 * workspace membership. Sessions are newest first, matching the sidebar's tie
 * rules and excluding blank, archived, subagent and side sessions.
 */
export function buildSessionIndex(
  list: SessionListState,
  workspaces: WorkspaceSnapshot,
  defaultWorkspaceLabel = 'default-workspace',
): SessionMetadataIndex {
  const archived = new Set(workspaces.archivedSessionIds);
  const labels = workspaceLabels(workspaces.items, defaultWorkspaceLabel);
  const seen = new Set<SessionId>();
  const entries: SessionMetadataEntry[] = [];
  for (const id of list.ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const summary = list.byId[id];
    if (summary === undefined || !isSearchableSession(summary, archived)) continue;
    entries.push({
      id: summary.id,
      title: sessionTitle(summary),
      workspace: labels.get(summary.id) ?? workspaceLabelFromPath(summary.cwd),
    });
  }
  entries.sort((left, right) => {
    const updated = (list.byId[right.id]?.updatedAt ?? 0) - (list.byId[left.id]?.updatedAt ?? 0);
    if (updated !== 0) return updated;
    return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
  });
  return { entries, byId: new Map(entries.map((entry) => [entry.id, entry])) };
}

function subsequenceScore(term: string, text: string, start: number): number | undefined {
  let cursor = start;
  let matched = 0;
  let contiguous = 0;
  for (const char of term) {
    const at = text.indexOf(char, cursor);
    if (at === -1) return undefined;
    if (matched > 0 && at === cursor) contiguous += 1;
    matched += 1;
    cursor = at + char.length;
  }
  const span = Math.max(1, cursor - start);
  const density = matched / span;
  const continuity = contiguous / Math.max(1, matched);
  const prefixBonus = start === 0 ? 0.35 : 0.15;
  return Math.min(0.99, density * 0.5 + continuity * 0.2 + prefixBonus);
}

function fuzzyNameScore(term: string, key: string): number | undefined {
  const stripped = strip(key);
  const folded = stripped.toLowerCase();
  if (folded.length !== stripped.length) return undefined;
  const at = folded.indexOf(term);
  if (at === 0) return 4;
  if (at > 0) return 3;
  if (term === '') return undefined;
  const first = codePointAt(term, 0);
  let best: number | undefined;
  let index = 0;
  for (const char of stripped) {
    if (wordStart(stripped, index) && char.toLowerCase() === first) {
      const score = subsequenceScore(term, folded, index);
      if (score !== undefined) best = best === undefined ? score : Math.max(best, score);
    }
    index += char.length;
  }
  return best === undefined ? undefined : 2 + best;
}

interface QueryTerm {
  readonly stripped: string;
  readonly folded: string;
}

function termScore(term: QueryTerm, entry: SessionMetadataEntry): number | undefined {
  let best: number | undefined;
  const take = (score: number | undefined): void => {
    if (score === undefined) return;
    best = best === undefined ? score : Math.max(best, score);
  };
  for (const key of [entry.title, entry.workspace]) {
    if (key !== '') take(fuzzyNameScore(term.folded, key));
  }
  if (term.folded !== '' && foldText(entry.id).includes(term.folded)) take(1);
  return best;
}

function wordAt(text: string, index: number): boolean {
  return index >= 0 && index < text.length && WORD_CHAR.test(text[index] as string);
}

function wholeWord(key: string, term: string): boolean {
  for (let at = key.indexOf(term); at !== -1; at = key.indexOf(term, at + 1)) {
    const opens = !wordAt(term, 0) || !wordAt(key, at - 1);
    const closes = !wordAt(term, term.length - 1) || !wordAt(key, at + term.length);
    if (opens && closes) return true;
  }
  return false;
}

function phrase(key: string, terms: readonly string[]): boolean {
  const [first, ...rest] = terms as [string, ...string[]];
  for (let at = key.indexOf(first); at !== -1; at = key.indexOf(first, at + 1)) {
    let end = at + first.length;
    const joined = rest.every((term) => {
      for (let gap = 0; gap <= PHRASE_GAP; gap += 1) {
        if (gap > 0 && wordAt(key, end + gap - 1)) return false;
        if (key.startsWith(term, end + gap)) {
          end += gap + term.length;
          return true;
        }
      }
      return false;
    });
    if (joined) return true;
  }
  return false;
}

export interface MetadataMatches {
  readonly index: SessionMetadataIndex;
  /** Literal title/workspace/ID hits, with in-order phrase and whole-word hits leading. */
  readonly literal: readonly SessionMetadataEntry[];
  /** Metadata hits that only occur inside longer words; they follow Host content hits. */
  readonly partial: readonly SessionMetadataEntry[];
  /** Metadata hits reached only through word-start fuzzy matching. */
  readonly fuzzy: readonly SessionMetadataEntry[];
}

/**
 * Rank local metadata once per query and index. Every query term must match
 * the title, workspace or ID before the metadata kind is classified.
 */
export function matchSessionMetadata(index: SessionMetadataIndex, query: string): MetadataMatches | undefined {
  const trimmed = query.trim();
  if (trimmed === '') return undefined;
  const terms: QueryTerm[] = trimmed
    .split(/\s+/u)
    .map((term) => ({ stripped: strip(term), folded: foldText(term) }))
    .filter((term) => term.folded !== '');
  if (terms.length === 0) {
    return { index, literal: [], partial: [], fuzzy: [...index.entries] };
  }

  const ranked: Array<{ readonly entry: SessionMetadataEntry; readonly score: number; readonly order: number }> = [];
  for (const [order, entry] of index.entries.entries()) {
    let score = 0;
    let matched = true;
    for (const term of terms) {
      const hit = termScore(term, entry);
      if (hit === undefined) {
        matched = false;
        break;
      }
      score += hit;
    }
    if (matched) ranked.push({ entry, score, order });
  }
  ranked.sort((left, right) => right.score - left.score || left.order - right.order);

  const foldedTerms = terms.map((term) => term.folded);
  const phrases: SessionMetadataEntry[] = [];
  const words: SessionMetadataEntry[] = [];
  const partial: SessionMetadataEntry[] = [];
  const fuzzy: SessionMetadataEntry[] = [];
  for (const { entry } of ranked) {
    const keys = [entry.title, entry.workspace, entry.id].map(foldText);
    if (!foldedTerms.every((term) => keys.some((key) => key.includes(term)))) {
      fuzzy.push(entry);
    } else if (foldedTerms.length > 1 && keys.some((key) => phrase(key, foldedTerms))) {
      phrases.push(entry);
    } else if (foldedTerms.every((term) => keys.some((key) => wholeWord(key, term)))) {
      words.push(entry);
    } else {
      partial.push(entry);
    }
  }
  return { index, literal: [...phrases, ...words], partial, fuzzy };
}

export interface SessionSearchResult extends SessionMetadataEntry {
  /** Host field for a full-text hit; title hits do not repeat their title in a snippet. */
  readonly field?: SessionSearchItem['field'];
  readonly snippet?: string;
  readonly highlights?: SessionSearchItem['highlights'];
}

export interface SessionSearchResultSet {
  readonly items: readonly SessionSearchResult[];
  readonly hasMore: boolean;
}

/**
 * Merge literal metadata, Host hits, partial-word metadata and fuzzy-only rows,
 * deduplicated by session and bounded to the current page. A Host hit promotes
 * its session ahead of lower metadata tiers and supplies its snippet.
 */
export function deriveSearchResults(
  local: MetadataMatches | undefined,
  content: { readonly items: readonly SessionSearchItem[]; readonly hasMore: boolean },
  limit: number,
): SessionSearchResultSet {
  if (local === undefined) return { items: [], hasMore: false };
  const pageLimit = Math.max(1, Math.floor(limit));
  const ordered: SessionId[] = [];
  const included = new Set<SessionId>();
  const include = (id: SessionId): void => {
    if (included.has(id) || !local.index.byId.has(id)) return;
    included.add(id);
    ordered.push(id);
  };

  for (const entry of local.literal) include(entry.id);

  const contentBySession = new Map<SessionId, SessionSearchItem>();
  for (const item of content.items) {
    if (!local.index.byId.has(item.sessionId) || contentBySession.has(item.sessionId)) continue;
    contentBySession.set(item.sessionId, item);
    include(item.sessionId);
  }

  for (const entry of [...local.partial, ...local.fuzzy]) include(entry.id);

  return {
    items: ordered.slice(0, pageLimit).map((id) => {
      const entry = local.index.byId.get(id) as SessionMetadataEntry;
      const match = contentBySession.get(id);
      return {
        ...entry,
        title: entry.title || (match?.title?.trim() ?? ''),
        ...(match === undefined
          ? {}
          : {
              field: match.field,
              snippet: match.snippet,
              highlights: match.highlights,
            }),
      };
    }),
    hasMore: content.hasMore || ordered.length > pageLimit,
  };
}
