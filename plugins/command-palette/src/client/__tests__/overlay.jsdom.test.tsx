import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CommandPaletteOverlay } from '../CommandPaletteOverlay.js';
import type {
  CommandPaletteOverlayProps,
  DirectoryFlowOwnerProps,
  DirectoryFlowRenderer,
} from '../CommandPaletteOverlay.js';
import { CommandHistory, RECENT_COMMANDS_STORAGE_KEY, type RecentCommandsStorage } from '../command-history.js';
import { en } from '../messages.js';
import type { PaletteTranslate } from '../messages.js';
import { PaletteController } from '../palette-controller.js';
import type { SessionListState, WorkspaceSnapshot } from '../types.js';
import { WorkspaceAddController } from '../workspace-add.js';
import {
  createSearchHarness,
  makeCommand,
  makeCommandsObservable,
  makeLocaleSource,
  makeSessionList,
  makeShortcutCatalog,
  makeThemeSource,
  makeWorkspaceSnapshot,
  scriptedSearchClient,
} from './fixtures.js';

const t: PaletteTranslate = (key, params = {}) =>
  en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));

let palette: PaletteController;
let openSession: ReturnType<typeof vi.fn<(sessionId: string) => void>>;
let startSession: ReturnType<typeof vi.fn<(workspaceId: string) => void>>;

const defaultLocales = makeLocaleSource({
  active: 'en',
  locales: [
    { id: 'zh', label: '中文', fallback: 'en' },
    { id: 'en', label: 'English' },
  ],
});
const defaultThemes = makeThemeSource({
  preference: 'light',
  themes: [
    { id: 'light', colorScheme: 'light' },
    { id: 'dark', colorScheme: 'dark' },
  ],
});

interface PreferenceProps {
  readonly locales?: CommandPaletteOverlayProps['locales'];
  readonly themes?: CommandPaletteOverlayProps['themes'];
  readonly setLocale?: (id: string) => void;
  readonly setTheme?: (id: string) => void;
  readonly recentCommands?: CommandPaletteOverlayProps['recentCommands'];
}

function props(
  sessions: CommandPaletteOverlayProps['sessions'],
  sessionList: SessionListState,
  workspaceSnapshot: WorkspaceSnapshot,
  commands: CommandPaletteOverlayProps['commands'] = makeCommandsObservable(),
  workspaceAdd: WorkspaceAddController = new WorkspaceAddController({
    createWorkspace: async () => ({ workspaceId: 'workspace-default' }),
    startSession: vi.fn(),
  }),
  renderFactorySlot: DirectoryFlowRenderer = () => null,
  shortcuts: CommandPaletteOverlayProps['shortcuts'] = makeShortcutCatalog(),
  fixedShortcuts?: CommandPaletteOverlayProps['fixedShortcuts'],
  preferences: PreferenceProps = {},
): CommandPaletteOverlayProps {
  return {
    palette,
    sessions,
    commands,
    recentCommands: preferences.recentCommands ?? new CommandHistory(null),
    shortcuts,
    fixedShortcuts,
    locales: preferences.locales ?? defaultLocales,
    themes: preferences.themes ?? defaultThemes,
    workspaceAdd,
    renderFactorySlot,
    openSession,
    startSession,
    setLocale: preferences.setLocale ?? vi.fn(),
    setTheme: preferences.setTheme ?? vi.fn(),
    useSessions: (selector) => selector(sessionList),
    useWorkspaces: (selector) => selector(workspaceSnapshot),
    t,
  };
}

function fixtureData(): {
  readonly sessionList: SessionListState;
  readonly workspaceSnapshot: WorkspaceSnapshot;
} {
  const sessionList = makeSessionList([
    { id: 'literal', title: 'Alpha guide', updatedAt: 6 },
    { id: 'host-only', title: '', updatedAt: 5 },
    { id: 'partial', title: 'Alphabet soup', updatedAt: 4 },
    { id: 'fuzzy', title: 'A long path has answers', updatedAt: 3 },
    { id: 'blank', title: 'Alpha blank', blank: true, updatedAt: 2 },
    { id: 'archived', title: 'Alpha archived', updatedAt: 1 },
  ]);
  const workspaceSnapshot = makeWorkspaceSnapshot(
    [{ workspaceId: 'ws', title: 'Work', sessionIds: sessionList.ids }],
    ['archived'],
  );
  return { sessionList, workspaceSnapshot };
}

function workspacePickerCommands(runNewSession: () => void = vi.fn()) {
  return makeCommandsObservable([
    makeCommand({
      id: 'action:newSession',
      title: 'New session',
      keywords: ['new session'],
      kind: 'action',
      run: runNewSession,
    }),
    makeCommand({
      id: 'action:newSessionInWorkspace',
      title: 'New session in workspace',
      keywords: ['new session', 'workspace', 'select workspace'],
      kind: 'action',
      followUp: 'workspacePicker',
    }),
  ]);
}

function preferencePickerCommands() {
  return makeCommandsObservable([
    makeCommand({
      id: 'action:changeLanguage',
      title: 'Change language',
      keywords: ['change language', 'language', 'locale'],
      kind: 'action',
      followUp: 'languagePicker',
    }),
    makeCommand({
      id: 'action:changeTheme',
      title: 'Change theme',
      keywords: ['change theme', 'theme', 'appearance'],
      kind: 'action',
      followUp: 'themePicker',
    }),
  ]);
}

function openWorkspacePickerFromCommands(input: HTMLElement): void {
  fireEvent.change(input, { target: { value: '>workspace' } });
  expect(screen.getByRole('option', { name: /New session in workspace/ })).toBeTruthy();
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(palette.getSnapshot().open).toBe(true);
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function groupDividers(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-group-divider="true"]'));
}

beforeEach(() => {
  vi.useFakeTimers();
  palette = new PaletteController();
  openSession = vi.fn<(sessionId: string) => void>();
  startSession = vi.fn<(workspaceId: string) => void>();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('command palette overlay', () => {
  test('opens focused without searching, closes on Escape and restores focus', () => {
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot)} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });
    expect(document.activeElement).toBe(input);
    expect(screen.getByText(en.emptyHint)).toBeTruthy();
    expect(screen.getByText('Select')).toBeTruthy();
    expect(screen.queryByText('Open')).toBeNull();
    expect(harness.calls).toHaveLength(0);

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(palette.getSnapshot().open).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  test('closes when the backdrop is pressed', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot)} />);
    fireEvent.click(document.querySelector('[data-test-modal-mask]') as HTMLElement);
    expect(palette.getSnapshot().open).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('combines immediate metadata matches with streamed Host hits and opens with Enter', async () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const close = vi.spyOn(palette, 'close');
    openSession.mockImplementation(() => {
      expect(palette.getSnapshot().open).toBe(false);
    });
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot)} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });

    fireEvent.change(input, { target: { value: 'alpha' } });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      expect.stringContaining('Alpha guideWork'),
      expect.stringContaining('Alphabet soupWork'),
      expect.stringContaining('A long path has answersWork'),
    ]);
    expect(harness.calls).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toContain('Searching sessions');
    expect(screen.getByRole('status').querySelector('[data-icon="loading"]')).toBeNull();

    await advance(150);
    expect(harness.calls).toHaveLength(1);
    expect(harness.calls[0]?.request).toEqual({ query: 'alpha', archived: 'exclude' });
    harness.calls[0]?.push({
      type: 'matches',
      items: [
        {
          sessionId: 'fuzzy',
          field: 'response',
          snippet: 'alpha response',
          highlights: [{ start: 0, end: 5 }],
        },
        {
          sessionId: 'host-only',
          title: 'Host title for ordinary',
          field: 'prompt',
          snippet: 'Alpha prompt',
          highlights: [{ start: 0, end: 5 }],
        },
        {
          sessionId: 'archived',
          field: 'response',
          snippet: 'archived',
          highlights: [],
        },
      ],
    });
    await flush();
    harness.calls[0]?.push({
      type: 'done',
      available: true,
      complete: true,
      hasMore: false,
    });
    await flush();

    const options = screen.getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      expect.stringContaining('Alpha guide'),
      expect.stringContaining('A long path has answersWork·alpha response'),
      expect.stringContaining('Host title for ordinaryWork·Alpha prompt'),
      expect.stringContaining('Alphabet soupWork'),
    ]);
    expect(options[0]?.querySelector('mark')?.textContent).toBe('Alpha');
    expect(options[1]?.querySelector('mark')?.textContent).toBe('alpha');
    expect(options[0]?.getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(close).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[1]?.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(close).toHaveBeenCalledTimes(1);
    expect(openSession).toHaveBeenCalledWith('fuzzy');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('loads the next page when the result list is scrolled to the end', async () => {
    const sessionList = makeSessionList(
      Array.from({ length: 41 }, (_, index) => ({
        id: `s${index}`,
        title: `Alpha ${index}`,
        updatedAt: 60 - index,
      })),
    );
    const harness = createSearchHarness();
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, makeWorkspaceSnapshot())} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });
    fireEvent.change(input, { target: { value: 'alpha' } });
    expect(screen.getAllByRole('option')).toHaveLength(20);
    expect(screen.queryByText('Show more')).toBeNull();
    await advance(150);
    harness.calls[0]?.push({ type: 'done', available: true, complete: true, hasMore: false });
    await flush();

    const body = screen.getByRole('listbox').parentElement as HTMLElement;
    Object.defineProperties(body, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, value: 800 },
      scrollTop: { configurable: true, writable: true, value: 200 },
    });
    fireEvent.scroll(body);
    expect(screen.getAllByRole('option')).toHaveLength(20);

    body.scrollTop = 600;
    fireEvent.scroll(body);
    expect(screen.getAllByRole('option')).toHaveLength(40);
    expect(harness.calls).toHaveLength(1);
    expect(screen.queryByText('Show more')).toBeNull();
  });

  test('loads the next page when keyboard navigation reaches the last row', async () => {
    const sessionList = makeSessionList(
      Array.from({ length: 21 }, (_, index) => ({
        id: `s${index}`,
        title: `Alpha ${index}`,
        updatedAt: 30 - index,
      })),
    );
    const harness = createSearchHarness();
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, makeWorkspaceSnapshot())} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });
    fireEvent.change(input, { target: { value: 'alpha' } });
    await advance(150);
    harness.calls[0]?.push({ type: 'done', available: true, complete: true, hasMore: false });
    await flush();
    expect(screen.getAllByRole('option')).toHaveLength(20);

    for (let step = 0; step < 18; step += 1) fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')).toHaveLength(20);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')).toHaveLength(21);
    expect(screen.getAllByRole('option')[19]?.getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByText('Show more')).toBeNull();
    expect(document.activeElement).toBe(input);
  });

  test('keeps metadata matches and explains unavailable, indexing and error states', async () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const unavailable = scriptedSearchClient([[{ type: 'done', available: false, complete: true, hasMore: false }]]);
    palette.open();
    const view = render(<CommandPaletteOverlay {...props(unavailable.client, sessionList, workspaceSnapshot)} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });
    fireEvent.change(input, { target: { value: 'alpha' } });
    await advance(150);
    expect(screen.getByRole('status').textContent).toContain('Message search is unavailable');
    expect(screen.getByRole('option', { name: /Alpha guide/ })).toBeTruthy();

    const indexing = scriptedSearchClient([
      [{ type: 'done', available: true, complete: false, hasMore: false, progress: { state: 'indexing' } }],
    ]);
    view.rerender(<CommandPaletteOverlay {...props(indexing.client, sessionList, workspaceSnapshot)} />);
    fireEvent.change(input, { target: { value: 'beta' } });
    await advance(150);
    expect(screen.getByRole('status').textContent).toContain('still being indexed');

    const harness = createSearchHarness();
    view.rerender(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot)} />);
    fireEvent.change(input, { target: { value: 'alpha' } });
    await advance(150);
    harness.calls[0]?.push({
      type: 'matches',
      items: [
        {
          sessionId: 'fuzzy',
          field: 'response',
          snippet: 'alpha body',
          highlights: [{ start: 0, end: 5 }],
        },
      ],
    });
    await flush();
    harness.calls[0]?.fail(new Error('Host unavailable'));
    await flush();
    expect(screen.getByRole('status').textContent).toContain('Message search failed');
    expect(screen.getByRole('option', { name: /Alpha guide/ })).toBeTruthy();
    expect(screen.getByRole('option', { name: /alpha body/ })).toBeTruthy();
  });

  test('ignores IME composition keys and starts searching after composition ends', async () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot)} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });

    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: 'alpha' } });
    await advance(300);
    expect(harness.calls).toHaveLength(0);
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(openSession).not.toHaveBeenCalled();

    fireEvent.compositionEnd(input, { data: 'alpha' });
    await advance(150);
    expect(harness.calls).toHaveLength(1);
    expect(harness.calls[0]?.request.query).toBe('alpha');
    expect(screen.getByRole('option', { name: /Alpha guide/ })).toBeTruthy();
  });

  test('opens command search with >, filters Go to entries and runs a panel after closing', async () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const runPlugins = vi.fn(() => {
      expect(palette.getSnapshot().open).toBe(false);
    });
    const commands = makeCommandsObservable([
      makeCommand({
        id: 'goto:panel:plugins',
        title: 'Go to Plugins',
        keywords: ['plugins'],
        current: true,
        run: runPlugins,
      }),
      makeCommand({
        id: 'goto:panel:git-history',
        title: 'Go to Git History',
        keywords: ['git-history'],
      }),
      makeCommand({
        id: 'goto:settings',
        title: 'Go to Settings',
        keywords: ['settings'],
      }),
    ]);
    palette.open('commands');
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot, commands)} />);
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    expect((input as HTMLInputElement).value).toBe('>');
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('option', { name: 'Go to Plugins — Current view' })).toBeTruthy();
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();

    fireEvent.change(input, { target: { value: '>git' } });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Go to Git History']);
    await advance(500);
    expect(harness.calls).toHaveLength(0);

    fireEvent.change(input, { target: { value: '>plugins' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(palette.getSnapshot().open).toBe(false);
    expect(runPlugins).toHaveBeenCalledTimes(1);
  });

  test('runs Go to Settings after closing the palette', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const runSettings = vi.fn(() => {
      expect(palette.getSnapshot().open).toBe(false);
    });
    const commands = makeCommandsObservable([
      makeCommand({
        id: 'goto:settings',
        title: 'Go to Settings',
        keywords: ['settings'],
        run: runSettings,
      }),
    ]);
    palette.open('commands');
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot, commands)} />);
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    fireEvent.change(input, { target: { value: '>settings' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(palette.getSnapshot().open).toBe(false);
    expect(runSettings).toHaveBeenCalledTimes(1);
  });

  test('opens the workspace picker in the same palette, filters locally and starts the chosen session', async () => {
    const { sessionList } = fixtureData();
    const workspaceSnapshot = makeWorkspaceSnapshot([
      { workspaceId: 'ws-alpha', title: 'Alpha', path: '/work/alpha' },
      { workspaceId: 'ws-beta', title: 'Beta', path: '/work/beta' },
      { workspaceId: 'ws-app-a', title: 'app', path: 'C:\\a\\app' },
      { workspaceId: 'ws-app-b', title: 'app', path: 'D:\\b\\app' },
    ]);
    const harness = createSearchHarness();
    const commands = workspacePickerCommands();
    startSession.mockImplementation(() => {
      expect(palette.getSnapshot().open).toBe(false);
    });
    palette.open('commands');
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot, commands)} />);
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'New session',
      'New session in workspace',
    ]);

    openWorkspacePickerFromCommands(input);
    const pickerInput = screen.getByRole('combobox', { name: 'Search workspaces' });
    expect(pickerInput).toBe(input);
    expect((input as HTMLInputElement).value).toBe('');
    expect(input.getAttribute('placeholder')).toBe('Select a workspace');
    expect(screen.getByRole('listbox', { name: 'Workspace results' })).toBeTruthy();
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'))).toEqual([
      'Alpha — /work/alpha',
      'Beta — /work/beta',
      'app (a\\app) — C:\\a\\app',
      'app (b\\app) — D:\\b\\app',
    ]);

    fireEvent.change(input, { target: { value: '>alpha' } });
    expect(screen.getByRole('combobox', { name: 'Search workspaces' })).toBe(input);
    expect(palette.getSnapshot().mode).toBe('commands');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toContain('No workspaces found');

    fireEvent.change(input, { target: { value: '/work/beta' } });
    const beta = screen.getByRole('option', { name: 'Beta — /work/beta' });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(beta.querySelector('mark')?.textContent).toBe('/work/beta');
    expect(harness.calls).toHaveLength(0);
    await advance(300);
    expect(harness.calls).toHaveLength(0);

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(palette.getSnapshot().open).toBe(false);
    expect(startSession).toHaveBeenCalledWith('ws-beta');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('closes the whole palette from the workspace picker on Escape or outside press', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const commands = workspacePickerCommands();
    palette.open('commands');
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot, commands)} />);
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    openWorkspacePickerFromCommands(input);
    expect(screen.getByRole('combobox', { name: 'Search workspaces' })).toBe(input);

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(palette.getSnapshot().open).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(startSession).not.toHaveBeenCalled();

    act(() => {
      palette.open('commands');
    });
    const reopened = screen.getByRole('combobox', { name: 'Search commands' });
    openWorkspacePickerFromCommands(reopened);
    fireEvent.click(document.querySelector('[data-test-modal-mask]') as HTMLElement);
    expect(palette.getSnapshot().open).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(startSession).not.toHaveBeenCalled();
  });

  test('follows workspace renames, additions and removals while the picker is open', () => {
    const { sessionList } = fixtureData();
    const harness = createSearchHarness();
    const commands = workspacePickerCommands();
    palette.open('commands');
    const view = render(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          makeWorkspaceSnapshot([{ workspaceId: 'ws-alpha', title: 'Alpha', path: '/work/alpha' }]),
          commands,
        )}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    openWorkspacePickerFromCommands(input);
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'))).toEqual([
      'Alpha — /work/alpha',
    ]);

    view.rerender(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          makeWorkspaceSnapshot([
            { workspaceId: 'ws-alpha', title: 'Alpha renamed', path: '/work/alpha' },
            { workspaceId: 'ws-beta', title: 'Beta', path: '/work/beta' },
          ]),
          commands,
        )}
      />,
    );
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'))).toEqual([
      'Alpha renamed — /work/alpha',
      'Beta — /work/beta',
    ]);

    view.rerender(<CommandPaletteOverlay {...props(harness.client, sessionList, makeWorkspaceSnapshot(), commands)} />);
    expect(screen.getByRole('combobox', { name: 'Search workspaces' })).toBe(input);
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toContain('No workspaces found');
    expect(palette.getSnapshot().open).toBe(true);
  });

  test('opens the language picker in the same palette, follows live locales, filters locally and changes the locale', async () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const locales = makeLocaleSource({
      active: 'en',
      locales: [
        { id: 'zh', label: '中文', fallback: 'en' },
        { id: 'en', label: 'English' },
        { id: 'ja', label: '日本語', fallback: 'en' },
      ],
    });
    const setLocale = vi.fn((_id: string) => {
      expect(palette.getSnapshot().open).toBe(false);
    });
    const commands = preferencePickerCommands();
    palette.open('commands');
    render(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          workspaceSnapshot,
          commands,
          undefined,
          undefined,
          undefined,
          undefined,
          { locales, setLocale },
        )}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    fireEvent.change(input, { target: { value: '>language' } });
    expect(screen.getByRole('option', { name: 'Change language' })).toBeTruthy();
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(palette.getSnapshot().open).toBe(true);
    expect(palette.getSnapshot().mode).toBe('commands');
    expect(screen.getByRole('combobox', { name: 'Search languages' })).toBe(input);
    expect((input as HTMLInputElement).value).toBe('');
    expect(input.getAttribute('placeholder')).toBe('Select a language');
    expect(screen.getByRole('listbox', { name: 'Language results' })).toBeTruthy();
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'))).toEqual([
      '中文',
      'English — Current',
      '日本語',
    ]);

    act(() => {
      locales.set({
        active: 'zh',
        locales: [
          { id: 'zh', label: '中文', fallback: 'en' },
          { id: 'en', label: 'English' },
          { id: 'ja', label: '日本語', fallback: 'en' },
          { id: 'fr', label: 'Français', fallback: 'en' },
        ],
      });
    });
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'))).toEqual([
      '中文 — Current',
      'English',
      '日本語',
      'Français',
    ]);

    fireEvent.change(input, { target: { value: '>zzzz' } });
    expect(screen.getByRole('combobox', { name: 'Search languages' })).toBe(input);
    expect(palette.getSnapshot().mode).toBe('commands');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toContain('No languages found');

    fireEvent.change(input, { target: { value: '日本' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: '日本語' }).querySelector('mark')?.textContent).toBe('日本');
    expect(harness.calls).toHaveLength(0);
    await advance(300);
    expect(harness.calls).toHaveLength(0);

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(palette.getSnapshot().open).toBe(false);
    expect(setLocale).toHaveBeenCalledWith('ja');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('opens the theme picker in the same palette, follows live themes, filters locally and changes the theme', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const themes = makeThemeSource({
      preference: 'system',
      themes: [
        { id: 'light', colorScheme: 'light' },
        { id: 'dark', colorScheme: 'dark' },
      ],
    });
    const setTheme = vi.fn((_id: string) => {
      expect(palette.getSnapshot().open).toBe(false);
    });
    const commands = preferencePickerCommands();
    palette.open('commands');
    render(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          workspaceSnapshot,
          commands,
          undefined,
          undefined,
          undefined,
          undefined,
          { themes, setTheme },
        )}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    fireEvent.change(input, { target: { value: '>theme' } });
    expect(screen.getByRole('option', { name: 'Change theme' })).toBeTruthy();
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(palette.getSnapshot().open).toBe(true);
    expect(screen.getByRole('combobox', { name: 'Search themes' })).toBe(input);
    expect((input as HTMLInputElement).value).toBe('');
    expect(input.getAttribute('placeholder')).toBe('Select a theme');
    expect(screen.getByRole('listbox', { name: 'Theme results' })).toBeTruthy();
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'))).toEqual([
      'Light',
      'Dark',
      'System — Current',
    ]);

    act(() => {
      themes.set({
        preference: 'dark',
        themes: [
          { id: 'light', colorScheme: 'light' },
          { id: 'dark', colorScheme: 'dark' },
          { id: 'solarized-dark', colorScheme: 'dark' },
        ],
      });
    });
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'))).toEqual([
      'Light',
      'Dark — Current',
      'System',
      'solarized-dark',
    ]);

    fireEvent.change(input, { target: { value: 'solar' } });
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'))).toEqual([
      'solarized-dark',
    ]);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(palette.getSnapshot().open).toBe(false);
    expect(setTheme).toHaveBeenCalledWith('solarized-dark');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('closes the whole palette from the language and theme pickers on Escape or outside press', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const setLocale = vi.fn();
    const setTheme = vi.fn();
    const commands = preferencePickerCommands();
    palette.open('commands');
    render(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          workspaceSnapshot,
          commands,
          undefined,
          undefined,
          undefined,
          undefined,
          { setLocale, setTheme },
        )}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    fireEvent.change(input, { target: { value: '>language' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('combobox', { name: 'Search languages' })).toBe(input);
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(palette.getSnapshot().open).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(setLocale).not.toHaveBeenCalled();

    act(() => {
      palette.open('commands');
    });
    const reopened = screen.getByRole('combobox', { name: 'Search commands' });
    fireEvent.change(reopened, { target: { value: '>theme' } });
    fireEvent.keyDown(reopened, { key: 'Enter' });
    expect(screen.getByRole('combobox', { name: 'Search themes' })).toBe(reopened);
    fireEvent.click(document.querySelector('[data-test-modal-mask]') as HTMLElement);
    expect(palette.getSnapshot().open).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(setTheme).not.toHaveBeenCalled();
  });

  test('shows action rows and runs Toggle right sidebar after closing', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const run = vi.fn(() => {
      expect(palette.getSnapshot().open).toBe(false);
    });
    const commands = makeCommandsObservable([
      makeCommand({
        id: 'action:toggleRightSidebar',
        title: 'Toggle right sidebar',
        keywords: ['right sidebar'],
        kind: 'action',
        run,
      }),
    ]);
    palette.open('commands');
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot, commands)} />);
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    const option = screen.getByRole('option', { name: 'Toggle right sidebar' });
    expect(option.textContent).toBe('Toggle right sidebar');
    fireEvent.change(input, { target: { value: '>right sidebar' } });
    expect(screen.getByRole('option', { name: /Toggle right sidebar/ })).toBeTruthy();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(palette.getSnapshot().open).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  test('shows effective shortcuts on matching command rows and updates live bindings', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const shortcuts = makeShortcutCatalog([
      { id: 'settings.open', keys: ['Ctrl', '+', 'Shift', '+', ','], aria: 'Control+Shift+Comma' },
      { id: 'session.new', keys: ['Ctrl', '+', 'N'], aria: 'Control+N' },
      { id: 'workspace.add', keys: [], aria: undefined },
    ]);
    const commands = makeCommandsObservable([
      makeCommand({
        id: 'goto:settings',
        shortcutId: 'settings.open',
        title: 'Go to Settings',
      }),
      makeCommand({
        id: 'action:newSession',
        shortcutId: 'session.new',
        title: 'New session',
        kind: 'action',
      }),
      makeCommand({
        id: 'action:newSessionInWorkspace',
        title: 'New session in workspace',
        kind: 'action',
      }),
      makeCommand({
        id: 'action:addWorkspace',
        shortcutId: 'workspace.add',
        title: 'Add workspace',
        kind: 'action',
      }),
    ]);
    palette.open('commands');
    render(
      <CommandPaletteOverlay
        {...props(harness.client, sessionList, workspaceSnapshot, commands, undefined, undefined, shortcuts)}
      />,
    );

    const settingsOption = screen.getByRole('option', { name: 'Go to Settings' });
    expect(settingsOption.getAttribute('aria-keyshortcuts')).toBe('Control+Shift+Comma');
    expect(settingsOption.querySelector('[aria-hidden="true"]')?.textContent).toBe('Ctrl+Shift+,');
    const newSessionOption = screen.getByRole('option', { name: 'New session' });
    expect(newSessionOption.querySelector('[aria-hidden="true"]')?.textContent).toBe('Ctrl+N');
    const workspaceOption = screen.getByRole('option', { name: 'New session in workspace' });
    expect(workspaceOption.hasAttribute('aria-keyshortcuts')).toBe(false);
    expect(workspaceOption.querySelector('[aria-hidden="true"]')).toBeNull();
    const addWorkspaceOption = screen.getByRole('option', { name: 'Add workspace' });
    expect(addWorkspaceOption.hasAttribute('aria-keyshortcuts')).toBe(false);
    expect(addWorkspaceOption.querySelector('[aria-hidden="true"]')).toBeNull();

    act(() => {
      shortcuts.set([
        { id: 'settings.open', keys: ['Ctrl', '+', ','], aria: 'Control+Comma' },
        { id: 'session.new', keys: ['Alt', '+', 'N'], aria: 'Alt+N' },
        { id: 'workspace.add', keys: ['Ctrl', '+', 'O'], aria: 'Control+O' },
      ]);
    });
    expect(
      screen.getByRole('option', { name: 'Go to Settings' }).querySelector('[aria-hidden="true"]')?.textContent,
    ).toBe('Ctrl+,');
    expect(screen.getByRole('option', { name: 'New session' }).getAttribute('aria-keyshortcuts')).toBe('Alt+N');
    expect(
      screen.getByRole('option', { name: 'Add workspace' }).querySelector('[aria-hidden="true"]')?.textContent,
    ).toBe('Ctrl+O');
  });

  test('shows fixed shortcut keycaps and updates them live', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const fixedShortcuts = makeShortcutCatalog([
      { id: 'fontSize.increase', keys: ['Ctrl', '+', '+'] },
      { id: 'fontSize.decrease', keys: ['Ctrl', '+', '-'] },
    ]);
    const commands = makeCommandsObservable([
      makeCommand({
        id: 'action:increaseFontSize',
        shortcutId: 'fontSize.increase',
        title: 'Increase font size',
        kind: 'action',
      }),
      makeCommand({
        id: 'action:decreaseFontSize',
        shortcutId: 'fontSize.decrease',
        title: 'Decrease font size',
        kind: 'action',
      }),
    ]);
    palette.open('commands');
    render(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          workspaceSnapshot,
          commands,
          undefined,
          undefined,
          makeShortcutCatalog(),
          fixedShortcuts,
        )}
      />,
    );
    const increase = screen.getByRole('option', { name: 'Increase font size' });
    expect(increase.querySelector('[aria-hidden="true"]')?.textContent).toBe('Ctrl++');
    expect(increase.hasAttribute('aria-keyshortcuts')).toBe(false);
    expect(
      screen.getByRole('option', { name: 'Decrease font size' }).querySelector('[aria-hidden="true"]')?.textContent,
    ).toBe('Ctrl+-');

    act(() => {
      fixedShortcuts.set([
        { id: 'fontSize.increase', keys: ['Alt', '+', '+'] },
        { id: 'fontSize.decrease', keys: ['Alt', '+', '-'] },
      ]);
    });
    expect(
      screen.getByRole('option', { name: 'Increase font size' }).querySelector('[aria-hidden="true"]')?.textContent,
    ).toBe('Alt++');
    expect(
      screen.getByRole('option', { name: 'Decrease font size' }).querySelector('[aria-hidden="true"]')?.textContent,
    ).toBe('Alt+-');
  });

  test('hosts the existing directory flow Factory for Add workspace', async () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const createWorkspace = vi.fn(async () => ({ workspaceId: 'workspace-1' }));
    const startSession = vi.fn();
    const workspaceAdd = new WorkspaceAddController({ createWorkspace, startSession });
    let flowOwner: DirectoryFlowOwnerProps | undefined;
    const renderFactorySlot: DirectoryFlowRenderer = vi.fn((_name, owner) => {
      flowOwner = owner;
      return null;
    });
    const runAdd = vi.fn(() => {
      workspaceAdd.request();
    });
    const commands = makeCommandsObservable([
      makeCommand({
        id: 'action:addWorkspace',
        title: 'Add workspace',
        kind: 'action',
        run: runAdd,
      }),
    ]);
    palette.open('commands');
    render(
      <CommandPaletteOverlay
        {...props(harness.client, sessionList, workspaceSnapshot, commands, workspaceAdd, renderFactorySlot)}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    fireEvent.change(input, { target: { value: '>add workspace' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(palette.getSnapshot().open).toBe(false);
    expect(runAdd).toHaveBeenCalledTimes(1);
    expect(renderFactorySlot).toHaveBeenCalledWith(
      'directory.browser',
      expect.objectContaining({ open: true, busy: false }),
      { fallback: null },
    );
    expect(flowOwner?.open).toBe(true);

    act(() => {
      flowOwner?.onPicked('/work/project');
    });
    expect(createWorkspace).toHaveBeenCalledWith('/work/project');
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(startSession).toHaveBeenCalledWith('workspace-1');
    expect(workspaceAdd.getSnapshot()).toEqual({ open: false, busy: false, error: null });
  });

  test('shows and dismisses a workspace Add failure', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const workspaceAdd = new WorkspaceAddController({
      createWorkspace: async () => ({ workspaceId: 'workspace-1' }),
      startSession: vi.fn(),
    });
    workspaceAdd.fail('chooser unavailable');
    render(
      <CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot, undefined, workspaceAdd)} />,
    );
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('chooser unavailable');
    fireEvent.click(document.querySelector('[data-test-modal-mask]') as HTMLElement);
    expect(workspaceAdd.getSnapshot().error).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('keeps the palette open when a command becomes unavailable before activation', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const run = vi.fn();
    const recentCommands = new CommandHistory(null);
    const commands = makeCommandsObservable([
      makeCommand({
        id: 'goto:panel:plugins',
        title: 'Go to Plugins',
        canRun: () => false,
        run,
      }),
    ]);
    palette.open('commands');
    render(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          workspaceSnapshot,
          commands,
          undefined,
          undefined,
          undefined,
          undefined,
          { recentCommands },
        )}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(palette.getSnapshot().open).toBe(true);
    expect(run).not.toHaveBeenCalled();
    expect(recentCommands.getSnapshot()).toEqual([]);
  });

  test('remembers accepted commands, shows recent sections first, and removes entries without running them', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    let stored: string | null = null;
    const storage: RecentCommandsStorage = {
      getItem: (key) => (key === RECENT_COMMANDS_STORAGE_KEY ? stored : null),
      setItem: (key, value) => {
        if (key === RECENT_COMMANDS_STORAGE_KEY) stored = value;
      },
    };
    const recentCommands = new CommandHistory(storage);
    const runSettings = vi.fn(() => {
      expect(palette.getSnapshot().open).toBe(false);
      expect(recentCommands.getSnapshot()).toEqual(['goto:settings']);
    });
    const commands = makeCommandsObservable([
      makeCommand({ id: 'goto:panel:plugins', title: 'Go to Plugins' }),
      makeCommand({ id: 'goto:panel:git-history', title: 'Go to Git History' }),
      makeCommand({ id: 'goto:settings', title: 'Go to Settings', run: runSettings }),
    ]);
    palette.open('commands');
    const view = render(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          workspaceSnapshot,
          commands,
          undefined,
          undefined,
          undefined,
          undefined,
          { recentCommands },
        )}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'))).toEqual([
      'Go to Git History',
      'Go to Plugins',
      'Go to Settings',
    ]);
    expect(screen.queryByRole('separator')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull();

    fireEvent.change(input, { target: { value: '>settings' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(runSettings).toHaveBeenCalledTimes(1);
    expect(stored).toBe(JSON.stringify(['goto:settings']));
    expect(palette.getSnapshot().open).toBe(false);

    const reloaded = new CommandHistory(storage);
    expect(reloaded.getSnapshot()).toEqual(['goto:settings']);
    view.rerender(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          workspaceSnapshot,
          commands,
          undefined,
          undefined,
          undefined,
          undefined,
          { recentCommands: reloaded },
        )}
      />,
    );
    act(() => {
      palette.open('commands');
    });
    const reopened = screen.getByRole('combobox', { name: 'Search commands' });
    const options = screen.getAllByRole('option');
    expect(options.map((option) => option.getAttribute('aria-label'))).toEqual([
      'Go to Settings — Recently used',
      'Go to Git History — Other commands',
      'Go to Plugins — Other commands',
    ]);
    expect(screen.queryByRole('separator')).toBeNull();
    expect(screen.getByText('Recently used').closest('[role="option"]')).toBe(options[0]);
    expect(screen.getByText('Other commands').closest('[role="option"]')).toBe(options[1]);
    expect(options[2]?.textContent).not.toContain('Other commands');
    const dividers = groupDividers();
    expect(dividers).toHaveLength(1);
    expect(dividers[0]?.getAttribute('aria-hidden')).toBe('true');
    expect(dividers[0]?.previousElementSibling).toBe(options[0]);
    expect(dividers[0]?.nextElementSibling).toBe(options[1]);
    expect(screen.queryByRole('button', { name: 'Remove Go to Plugins from recently used' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Remove Go to Settings from recently used' }));
    expect(palette.getSnapshot().open).toBe(true);
    expect(document.activeElement).toBe(reopened);
    expect(runSettings).toHaveBeenCalledTimes(1);
    expect(reloaded.getSnapshot()).toEqual([]);
    expect(stored).toBe('[]');
    expect(screen.getAllByRole('option').map((option) => option.getAttribute('aria-label'))).toEqual([
      'Go to Git History',
      'Go to Plugins',
      'Go to Settings',
    ]);
    expect(screen.queryByText('Recently used')).toBeNull();
    expect(screen.queryByText('Other commands')).toBeNull();
    expect(groupDividers()).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull();
  });

  test('groups recent title matches, other title matches and keyword-only similar commands', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const recentCommands = new CommandHistory(null);
    recentCommands.record('recent-keyword');
    recentCommands.record('recent-label');
    const commands = makeCommandsObservable([
      makeCommand({
        id: 'recent-keyword',
        title: 'Toolbox',
        keywords: ['git log'],
      }),
      makeCommand({
        id: 'direct',
        title: 'Git log',
      }),
      makeCommand({
        id: 'similar',
        title: 'Terminal',
        keywords: ['git log', 'workspace files'],
      }),
      makeCommand({
        id: 'recent-label',
        title: 'Git log graph',
      }),
    ]);
    palette.open('commands');
    render(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          workspaceSnapshot,
          commands,
          undefined,
          undefined,
          undefined,
          undefined,
          { recentCommands },
        )}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    fireEvent.change(input, { target: { value: '>git log' } });
    const options = screen.getAllByRole('option');
    expect(options.map((option) => option.getAttribute('aria-label'))).toEqual([
      'Git log graph — Recently used',
      'Git log — Other commands',
      'Terminal — Similar commands',
      'Toolbox — Similar commands',
    ]);
    expect(screen.getByText('Recently used').closest('[role="option"]')).toBe(options[0]);
    expect(screen.getByText('Other commands').closest('[role="option"]')).toBe(options[1]);
    expect(screen.getByText('Similar commands').closest('[role="option"]')).toBe(options[2]);
    expect(options[1]?.textContent).not.toContain('Recently used');
    expect(options[3]?.textContent).not.toContain('Similar commands');
    const dividers = groupDividers();
    expect(dividers).toHaveLength(2);
    expect(dividers[0]?.previousElementSibling).toBe(options[0]);
    expect(dividers[0]?.nextElementSibling).toBe(options[1]);
    expect(dividers[1]?.previousElementSibling).toBe(options[1]);
    expect(dividers[1]?.nextElementSibling).toBe(options[2]);

    fireEvent.change(input, { target: { value: '>workspace files' } });
    const onlySimilar = screen.getAllByRole('option');
    expect(onlySimilar.map((option) => option.getAttribute('aria-label'))).toEqual(['Terminal — Similar commands']);
    expect(screen.getByText('Similar commands').closest('[role="option"]')).toBe(onlySimilar[0]);
    expect(screen.queryByText('Recently used')).toBeNull();
    expect(screen.queryByText('Other commands')).toBeNull();
    expect(groupDividers()).toHaveLength(0);
  });

  test('highlights only the ordered query characters used in the matched title', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const recentCommands = new CommandHistory(null);
    recentCommands.record('change-theme');
    const commands = makeCommandsObservable([
      makeCommand({ id: 'add-workspace', title: 'Add workspace', kind: 'action' }),
      makeCommand({ id: 'new-terminal', title: 'New terminal', kind: 'action' }),
      makeCommand({
        id: 'change-theme',
        title: 'Change theme',
        keywords: ['appearance', 'switch theme'],
        kind: 'action',
      }),
      makeCommand({ id: 'git-graph', title: 'Git Graph: Add Git Repository...', kind: 'action' }),
      makeCommand({ id: 'git-tag', title: 'Git: Create Tag...', kind: 'action' }),
      makeCommand({ id: 'git-history', title: 'Go to Git History', kind: 'action' }),
    ]);
    palette.open('commands');
    render(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          workspaceSnapshot,
          commands,
          undefined,
          undefined,
          undefined,
          undefined,
          { recentCommands },
        )}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    const marks = (option: HTMLElement | undefined): (string | null)[] =>
      Array.from(option?.querySelectorAll('mark') ?? []).map((mark) => mark.textContent);

    fireEvent.change(input, { target: { value: '>a w' } });
    let options = screen.getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Add workspace']);
    expect(marks(options[0])).toEqual(['A', 'w']);

    fireEvent.change(input, { target: { value: '>gitga' } });
    options = screen.getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Git Graph: Add Git Repository...']);
    expect(marks(options[0])).toEqual(['Git', 'G', 'A']);

    fireEvent.change(input, { target: { value: '>gitag' } });
    options = screen.getAllByRole('option');
    expect(options).toHaveLength(2);
    expect(marks(options.find((option) => option.textContent?.includes('Git Graph')))).toEqual(['Git', 'A', 'G']);
    expect(marks(options.find((option) => option.textContent?.includes('Git: Create Tag')))).toEqual(['Gi', 'Tag']);

    fireEvent.change(input, { target: { value: '>git h' } });
    options = screen.getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Go to Git History']);
    expect(marks(options[0])).toEqual(['Git', 'H']);
  });

  test('shows the remove button only on the selected recent command', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const recentCommands = new CommandHistory(null);
    recentCommands.record('goto:panel:plugins');
    recentCommands.record('goto:settings');
    const commands = makeCommandsObservable([
      makeCommand({ id: 'goto:panel:plugins', title: 'Go to Plugins' }),
      makeCommand({ id: 'goto:panel:git-history', title: 'Go to Git History' }),
      makeCommand({ id: 'goto:settings', title: 'Go to Settings' }),
    ]);
    palette.open('commands');
    render(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          workspaceSnapshot,
          commands,
          undefined,
          undefined,
          undefined,
          undefined,
          { recentCommands },
        )}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Search commands' });
    const options = screen.getAllByRole('option');
    expect(options.map((option) => option.getAttribute('aria-label'))).toEqual([
      'Go to Settings — Recently used',
      'Go to Plugins — Recently used',
      'Go to Git History — Other commands',
    ]);
    const recentLabel = screen.getByText('Recently used');
    const removeSettings = screen.getByRole('button', { name: 'Remove Go to Settings from recently used' });
    expect(recentLabel.closest('[role="option"]')).toBe(options[0]);
    expect(recentLabel.compareDocumentPosition(removeSettings) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(screen.getByText('Other commands').closest('[role="option"]')).toBe(options[2]);
    const dividers = groupDividers();
    expect(dividers).toHaveLength(1);
    expect(dividers[0]?.previousElementSibling).toBe(options[1]);
    expect(dividers[0]?.nextElementSibling).toBe(options[2]);
    expect(screen.queryByRole('button', { name: 'Remove Go to Plugins from recently used' })).toBeNull();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('button', { name: 'Remove Go to Plugins from recently used' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove Go to Settings from recently used' })).toBeNull();
    expect(recentLabel.parentElement?.lastElementChild).toBe(recentLabel);
    expect(screen.queryByRole('button', { name: 'Remove Go to Git History from recently used' })).toBeNull();
    expect(recentCommands.getSnapshot()).toEqual(['goto:settings', 'goto:panel:plugins']);
  });

  test('records follow-up commands when chosen, not the picker rows selected afterward', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const recentCommands = new CommandHistory(null);
    recentCommands.record('action:changeTheme');
    const setLocale = vi.fn();
    const commands = preferencePickerCommands();
    palette.open('commands');
    render(
      <CommandPaletteOverlay
        {...props(
          harness.client,
          sessionList,
          workspaceSnapshot,
          commands,
          undefined,
          undefined,
          undefined,
          undefined,
          { recentCommands, setLocale },
        )}
      />,
    );
    const options = screen.getAllByRole('option');
    expect(options.map((option) => option.getAttribute('aria-label'))).toEqual([
      'Change theme — Recently used',
      'Change language — Other commands',
    ]);
    expect(screen.queryByRole('separator')).toBeNull();
    expect(screen.getByText('Recently used').closest('[role="option"]')).toBe(options[0]);
    expect(screen.getByText('Other commands').closest('[role="option"]')).toBe(options[1]);
    const dividers = groupDividers();
    expect(dividers).toHaveLength(1);
    expect(dividers[0]?.previousElementSibling).toBe(options[0]);
    expect(dividers[0]?.nextElementSibling).toBe(options[1]);

    const input = screen.getByRole('combobox', { name: 'Search commands' });
    fireEvent.change(input, { target: { value: '>language' } });
    expect(screen.getByRole('option', { name: 'Change language' })).toBeTruthy();
    expect(screen.queryByText('Recently used')).toBeNull();
    expect(screen.queryByText('Other commands')).toBeNull();
    expect(groupDividers()).toHaveLength(0);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(palette.getSnapshot().open).toBe(true);
    expect(screen.getByRole('combobox', { name: 'Search languages' })).toBe(input);
    expect(recentCommands.getSnapshot()).toEqual(['action:changeLanguage', 'action:changeTheme']);

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(setLocale).toHaveBeenCalledWith('zh');
    expect(recentCommands.getSnapshot()).toEqual(['action:changeLanguage', 'action:changeTheme']);
  });

  test('switches modes from a leading > while preserving text and cancels Host search', async () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const commands = makeCommandsObservable([
      makeCommand({
        id: 'goto:panel:alpha',
        title: 'Go to Alpha',
      }),
    ]);
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot, commands)} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });
    fireEvent.change(input, { target: { value: 'alpha' } });
    expect(harness.calls).toHaveLength(0);
    await advance(150);
    expect(harness.calls).toHaveLength(1);
    const firstSignal = harness.calls[0]?.signal;

    fireEvent.change(input, { target: { value: '>alpha' } });
    expect((input as HTMLInputElement).value).toBe('>alpha');
    expect(screen.getByRole('combobox', { name: 'Search commands' })).toBe(input);
    expect(palette.getSnapshot().mode).toBe('commands');
    expect(firstSignal?.aborted).toBe(true);
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: /Go to Alpha/ })).toBeTruthy();
    await advance(500);
    expect(harness.calls).toHaveLength(1);

    fireEvent.change(input, { target: { value: 'alpha' } });
    expect(screen.getByRole('combobox', { name: 'Search sessions' })).toBe(input);
    expect(palette.getSnapshot().mode).toBe('sessions');
    await advance(150);
    expect(harness.calls).toHaveLength(2);
    expect(harness.calls[1]?.request.query).toBe('alpha');
    expect(screen.getByRole('option', { name: /Alpha guide/ })).toBeTruthy();
  });

  test('switches to command mode only when a composing > commits', async () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const commands = makeCommandsObservable([
      makeCommand({
        id: 'goto:panel:alpha',
        title: 'Go to Alpha',
      }),
    ]);
    palette.open();
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot, commands)} />);
    const input = screen.getByRole('combobox', { name: 'Search sessions' });

    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: '>alpha' } });
    expect(palette.getSnapshot().mode).toBe('sessions');
    expect(screen.getByRole('combobox', { name: 'Search sessions' })).toBe(input);
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    await advance(300);
    expect(harness.calls).toHaveLength(0);

    fireEvent.compositionEnd(input, { data: '>alpha' });
    expect(palette.getSnapshot().mode).toBe('commands');
    expect(screen.getByRole('combobox', { name: 'Search commands' })).toBe(input);
    expect(screen.getByRole('option', { name: /Go to Alpha/ })).toBeTruthy();
    expect(harness.calls).toHaveLength(0);
  });

  test('updates command results when registrations change while open', () => {
    const { sessionList, workspaceSnapshot } = fixtureData();
    const harness = createSearchHarness();
    const commands = makeCommandsObservable([makeCommand({ id: 'goto:panel:plugins', title: 'Go to Plugins' })]);
    palette.open('commands');
    render(<CommandPaletteOverlay {...props(harness.client, sessionList, workspaceSnapshot, commands)} />);
    expect(screen.getAllByRole('option')).toHaveLength(1);

    act(() => {
      commands.set([
        makeCommand({ id: 'goto:panel:plugins', title: 'Go to Plugins' }),
        makeCommand({ id: 'goto:panel:notes', title: 'Go to Notes' }),
      ]);
    });
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(screen.getByRole('option', { name: /Go to Notes/ })).toBeTruthy();
  });
});
