# Git History data flow

[Git History](../README.md) reads local Git data on the host and draws the graph in the page.
The workspace registry determines which directories can be queried.

## From workspace to commit page

[Host routes](../src/host/index.ts) use the prefix `/api/dshai/git-history/`. The
[client paths](../src/client/constants.ts) omit the leading slash so they follow the page's base URL.

| Request                              | Host behavior                                                                                                                                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET state`                          | Read settings and probe registered workspaces with up to four concurrent workers. Missing Git fails the request. Ordinary non-repositories are skipped in the UI.                              |
| `GET commits?workspaceId=…&offset=…` | Resolve the ID in the current registry, check the offset and probe the work tree again. The host selects the page size.                                                                        |
| `GET settings` and `POST settings`   | Read or validate and persist a settings patch through [settings.ts](../src/host/settings.ts).                                                                                                  |
| `GET view` and `POST view`           | Read or validate and retain the selected workspace, loaded history and scroll position for this Host activation. The [shared validator](../src/shared/view-memory.ts) rejects malformed views. |

[The Git runner](../src/host/git.ts) uses the subprocess service with prompts disabled, a 30-second
deadline and a 32 MiB stdout limit per command. Keep the browser input to a workspace ID and
offset. Resolve the working directory on the host.

1. `for-each-ref` supplies branches, remotes and tags. Skip symbolic refs and peel annotated
   tags to the target commit. `rev-parse` resolves `HEAD` separately so detached commits count.
2. `log --date-order` reads all branch, remote and tag histories plus a valid `HEAD`. Preserve
   the ten NUL-separated fields and parent-after-child ordering. Request one extra commit to
   detect another page. Only offset zero runs `rev-list --count` for the total.
3. [Commit rows](../src/client/commit-row.tsx) keep the summary on one line. [Reference grouping](../src/client/refs-merge.ts)
   folds a remote-tracking branch at the same commit into its same-named local branch label, shown as
   `main | origin` with a vertical divider; unmatched references stay separate. When references exceed
   its width, [the overflow calculation](../src/client/refs-overflow.ts) reserves room for a `+N`
   indicator using the rendered chips' widths, and expanding the row uses the same grouped labels
   and shows each date with its local time zone.
4. [Graph layout](../src/client/graph-layout.ts) tracks the parent hash each lane awaits. A first parent
   continues a lane and additional parents can open others. Unloaded parents leave open ends.
   Recompute over all loaded commits after appending a page.
5. [Commit graph](../src/client/commit-graph.tsx) maps row geometry to SVG. Check alignment after a row
   expands and after resizing. At the 176 px cap the rail clips and fades, leaving room for text.

## Jumping to a parent

[Commit row](../src/client/commit-row.tsx) renders every parent hash as a button.
[The history view](../src/client/history-view.tsx) asks [the jump decision](../src/client/commit-jump.ts) what
to do with the clicked hash: a loaded commit expands and scrolls into view with focus on its
summary; otherwise the view requests older pages one at a time until the parent arrives. When
the history runs out the view reports the missing parent. A failed page request waits for
**Retry** before the jump continues. The target row carries its commit hash in
`data-commit-hash` so the view can find and focus it.

## Refresh and memory

[The panel](../src/client/git-history-panel.tsx) paints the welcome content immediately on a cold
start. [View memory](../src/client/view-memory.ts) caches the workspace list and settings across
mounts and mirrors the selected workspace, loaded commits and scroll position. The [Host
activation](../src/host/index.ts) owns the durable copy of that view in memory; [view
sync](../src/client/view-sync.ts) restores it when a fresh client module mounts and sends each local
change back to the Host. A fresh client module therefore restores the same view after a page reload
or client module replacement. The Host expects history to belong to the selected workspace and
clears the view when the plugin is disabled or reloaded on the Host, or when the app restarts.
Returning to the welcome page or losing the selected repository drops the cached commits and
scroll position locally and in the Host.

[The history view](../src/client/history-view.tsx) paints remembered rows, restores scroll position
and refreshes from offset zero until it covers the previous range or reaches the end. Request
IDs guard against stale responses. A failed refresh leaves the old rows visible. Scroll saves wait
for a 250 ms quiet period; a row change saves immediately.

[The window-return listener](../src/client/window-return.ts) refreshes the view after the page becomes
visible and focused again. `window` `focus` and `document` `visibilitychange` both run the same
check for a visible page with `document.hasFocus()` set. Returning from a terminal triggers
`focus`; minimizing the window or switching browser tabs triggers `visibilitychange`. Like the
**Refresh** button, this calls the quiet refresh of the loaded range. There is no polling.

While the end marker is visible, load another page if there is more data and no request or
load-more error blocks it. Retry or refresh resumes loading after a failure.

### When refs move between pages

Counting only on the first page avoids traversing the entire history on each scroll. The view
deduplicates commits by hash and refreshes if the merged count and `hasMore` contradict the
original total. Request IDs discard superseded replies, but two successive reads can still
observe different revisions. A ref change that preserves the count can leave an old commit in
the loaded range and omit its replacement.

An open question is whether to restart pagination when the selected refs change. Compare the
loaded hashes after a same-count rewrite with a fresh read from offset zero. Measure the
extra work on an unchanged repository before choosing a detection strategy. The
[browser preview](#browser-preview) uses fixed pages and cannot settle this question.

Settings live in `$DSH_HOME/storages/@dshai-git-history/config.json`. The old `pageSize`
can supply both counts. Keep the host limits in sync with the client constants.
[The settings form](../src/client/settings-form.tsx) is registered in dsh's
`plugins.bundle.config` slot for the `@dshai/git-history` bundle. It validates both fields, queues
edits during a save and [announces](../src/client/settings-events.ts) successful saves. A changed
initial size reloads the first page. A changed load-more size applies to subsequent requests.

## Browser preview

After [workspace setup](../../../docs/development.md), run from the root.

```sh
pnpm --filter @dshai/git-history demo:build
pnpm --filter @dshai/git-history demo:capture
```

[Build](../demo/build.mjs) generates `demo/data/fixtures.json` and bundles the real
`GitHistoryView` and CSS into `demo/dist/`. For manual inspection open [demo/index.html](../demo/index.html)
after building. Append `?fixture=branchy&theme=dark` to try parallel branches and merges.
Use `linear` for pagination, `wide` for twenty concurrent lanes, and `tags` for a commit with
more references than fit in its summary.

[Capture](../demo/capture.mjs) launches headless Chromium. Set `CHROME_PATH` to the browser
executable if discovery fails. Inspect `demo/shots/` and `demo/data/metrics.json` for expansion,
automatic loading, light and dark themes, and widths of 1280, 760 and 420 px. Generated data,
bundles and screenshots are ignored. Fixtures bypass the host and dsh shell.

See also [host tests](../src/host/__tests__/host.test.ts), [Git tests](../src/host/__tests__/git.test.ts),
[settings tests](../src/host/__tests__/settings.test.ts),
[graph tests](../src/client/__tests__/graph-layout.node.test.ts),
[commit jump tests](../src/client/__tests__/commit-jump.node.test.ts),
[panel memory tests](../src/client/__tests__/panel-memory.jsdom.test.tsx),
[Host view memory tests](../src/client/__tests__/host-view-memory.jsdom.test.tsx) and
[shared view tests](../src/shared/__tests__/view-memory.test.ts),
[ref overflow tests](../src/client/__tests__/refs-overflow.node.test.ts),
[ref grouping tests](../src/client/__tests__/refs-merge.node.test.ts),
[window-return tests](../src/client/__tests__/window-return.jsdom.test.ts) and
[live checks](../../../docs/testing.md#live-check).
