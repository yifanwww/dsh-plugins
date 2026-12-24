// @ts-nocheck
import { createRoot } from 'react-dom/client';
import { GitHistoryView } from '../src/client/history-view.js';
import { en } from '../src/client/locales.js';
import '../src/client/client.css';
import fixtures from './data/fixtures.json';

const params = new URLSearchParams(location.search);
const fixtureName = params.get('fixture') ?? 'branchy';
const fixture = (fixtures as Record<string, any>)[fixtureName];
if (fixture === undefined) throw new Error(`unknown fixture ${fixtureName}`);
if (params.get('theme') === 'dark') document.body.setAttribute('data-ds-dark-theme', '');

const calls: string[] = [];
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = new URL(String(input), location.href);
  calls.push(url.pathname + url.search);
  if (url.pathname.endsWith('/commits')) {
    const offset = url.searchParams.get('offset') ?? '0';
    const page = fixture.pages[offset] ?? { commits: [], hasMore: false };
    return new Response(
      JSON.stringify({
        ok: true,
        workspace: fixture.workspace,
        root: fixture.root,
        settings: fixture.settings,
        limit: offset === '0' ? fixture.settings.initialLoadSize : fixture.settings.loadMoreSize,
        offset: Number(offset),
        hasMore: page.hasMore,
        total: offset === '0' ? fixture.total : null,
        refs: fixture.refs,
        commits: page.commits,
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }
  return new Response(JSON.stringify({ ok: false, error: { message: 'not found' } }), { status: 404 });
}) as typeof fetch;

window.__graphHarness = { calls, fixtureName };
const translate = (key: string) => en[key] ?? key;
const root = createRoot(document.getElementById('root')!);
root.render(
  <GitHistoryView
    t={translate}
    workspace={fixture.workspace}
    settings={fixture.settings}
    onSwitchWorkspace={() => {}}
  />,
);
