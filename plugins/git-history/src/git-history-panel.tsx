import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest, normalizeSettings, normalizeState } from './api';
import { C, ROUTES } from './constants';
import { describeError } from './errors';
import { GitHistoryView } from './history-view';
import { en } from './locales';
import type { PluginState, Translate } from './types';
import { PageHeader, PageState } from './ui';
import {
  forgetWorkspace,
  rememberPluginState,
  rememberWelcomePage,
  rememberWorkspace,
  viewMemory,
} from './view-memory';
import { GitHistoryWelcome } from './welcome';
import { onSettingsChanged } from './settings-events';

export function GitHistoryPanel({ t }: { t?: Translate }) {
  const tr: Translate = typeof t === 'function' ? t : (key) => en[key] ?? key;
  // A returning panel already has the plugin state (and, for a selected
  // workspace, its history) in module memory, so it paints the welcome page
  // or history on the first render and refreshes in the background. A cold
  // start shows the loading pages until /state answers.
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
      const next = normalizeState(await apiRequest<unknown>(ROUTES.state));
      if (id !== stateRequest.current) return;
      setState(next);
      setPhase('ready');
      const remembered = viewMemory.workspaceId;
      if (remembered !== null) {
        const workspace = next.workspaces.find((entry) => entry.id === remembered);
        if (workspace === undefined || !workspace.isGitRepo) {
          forgetWorkspace(remembered);
          setWorkspaceId(null);
        }
      }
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
    setWorkspaceId(id);
  }, []);

  const openWelcome = useCallback(() => {
    rememberWelcomePage();
    setWorkspaceId(null);
    // The welcome page is already on screen from memory; refresh its
    // workspace list in the background.
    void loadState();
  }, [loadState]);

  if (phase === 'loading') {
    return (
      <div className={C('page')}>
        <PageHeader t={tr} />
        <PageState>
          <p role="status">{tr('loading')}</p>
        </PageState>
      </div>
    );
  }

  if (phase === 'error' || state === null) {
    return (
      <div className={C('page')}>
        <PageHeader t={tr} />
        <PageState>
          <p role="alert">{describeError(stateError, tr)}</p>
          <button type="button" className={C('button')} onClick={() => void loadState()}>
            {tr('retry')}
          </button>
        </PageState>
      </div>
    );
  }

  const active = state.workspaces.find((workspace) => workspace.id === workspaceId && workspace.isGitRepo);
  if (active === undefined) {
    return <GitHistoryWelcome t={tr} workspaces={state.workspaces} onOpen={openWorkspace} />;
  }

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
