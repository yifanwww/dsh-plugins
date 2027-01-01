import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { apiRequest, normalizeSettings, normalizeState } from './api.js';
import { ROUTES } from './constants.js';
import { describeError } from './errors.js';
import { GitHistoryView } from './history-view.js';
import { en } from './locales.js';
import type { PluginState, Translate } from './types.js';
import { PageHeader, PageState } from './ui.js';
import uiStyles from './ui.module.css';
import {
  forgetWorkspace,
  rememberPluginState,
  rememberWelcomePage,
  rememberWorkspace,
  viewMemory,
} from './view-memory.js';
import { GitHistoryWelcome } from './welcome.js';
import { onSettingsChanged } from './settings-events.js';
import { hydrateViewMemoryFromHost, persistViewMemory } from './view-sync.js';

export interface GitHistoryPanelProps {
  readonly t?: Translate;
}

export function GitHistoryPanel({ t }: GitHistoryPanelProps): ReactNode {
  const tr: Translate = typeof t === 'function' ? t : (key) => en[key] ?? key;
  // A returning panel already has the plugin state (and, for a selected
  // workspace, its history) in module memory, so it paints the welcome page
  // or history on the first render and refreshes in the background. On a cold
  // start the welcome page is there from the first render too: only its
  // workspace list waits for /state, while a remembered workspace keeps the
  // loading page until its state arrives.
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>(() =>
    viewMemory.state === null ? 'loading' : 'ready',
  );
  const [state, setState] = useState<PluginState | null>(() => viewMemory.state);
  const [stateError, setStateError] = useState<unknown>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(() => viewMemory.workspaceId);
  const stateRequest = useRef(0);

  const loadState = useCallback(async () => {
    const id = ++stateRequest.current;
    setStateError(null);
    // Keep cached data on screen while its refresh is in flight.
    setPhase((previous) => (previous === 'ready' ? 'ready' : 'loading'));
    try {
      const [body] = await Promise.all([apiRequest<unknown>(ROUTES.state), hydrateViewMemoryFromHost()]);
      if (id !== stateRequest.current) return;
      const next = normalizeState(body);
      let nextWorkspaceId = viewMemory.workspaceId;
      const remembered = viewMemory.workspaceId;
      if (remembered !== null) {
        const workspace = next.workspaces.find((entry) => entry.id === remembered);
        if (workspace === undefined || !workspace.isGitRepo) {
          forgetWorkspace(remembered);
          persistViewMemory();
          nextWorkspaceId = null;
        }
      }
      setState(next);
      setPhase('ready');
      setWorkspaceId(nextWorkspaceId);
    } catch (error) {
      if (id !== stateRequest.current) return;
      setStateError(error);
      setPhase((previous) => (previous === 'ready' ? 'ready' : 'error'));
    }
  }, []);

  useEffect(() => {
    void loadState();
    return () => {
      stateRequest.current += 1;
    };
  }, [loadState]);

  useEffect(() => {
    if (state === null) return;
    rememberPluginState(state);
  }, [state]);

  useEffect(
    () =>
      onSettingsChanged((settings) => {
        const normalized = normalizeSettings(settings);
        setState((previous) => (previous === null ? previous : { ...previous, settings: normalized }));
      }),
    [],
  );

  const openWorkspace = useCallback((id: string) => {
    rememberWorkspace(id);
    persistViewMemory();
    setWorkspaceId(id);
  }, []);

  const openWelcome = useCallback(() => {
    rememberWelcomePage();
    persistViewMemory();
    setWorkspaceId(null);
    // The welcome page is already on screen from memory; refresh its
    // workspace list in the background.
    void loadState();
  }, [loadState]);

  if (state !== null) {
    const active = state.workspaces.find((workspace) => workspace.id === workspaceId && workspace.isGitRepo);
    if (active !== undefined) {
      return (
        <GitHistoryView
          key={active.id}
          t={tr}
          workspace={active}
          settings={state.settings}
          onSwitchWorkspace={openWelcome}
        />
      );
    }
    return <GitHistoryWelcome t={tr} state={{ phase: 'ready', workspaces: state.workspaces }} onOpen={openWorkspace} />;
  }

  if (workspaceId === null) {
    return (
      <GitHistoryWelcome
        t={tr}
        state={
          phase === 'error'
            ? { phase: 'error', error: stateError, onRetry: () => void loadState() }
            : { phase: 'loading' }
        }
        onOpen={openWorkspace}
      />
    );
  }

  if (phase === 'loading') {
    return (
      <div className={uiStyles.page}>
        <PageHeader t={tr} />
        <PageState>
          <p role="status">{tr('loading')}</p>
        </PageState>
      </div>
    );
  }

  return (
    <div className={uiStyles.page}>
      <PageHeader t={tr} />
      <PageState>
        <p role="alert">{describeError(stateError, tr)}</p>
        <button type="button" className={uiStyles.button} onClick={() => void loadState()}>
          {tr('retry')}
        </button>
      </PageState>
    </div>
  );
}
