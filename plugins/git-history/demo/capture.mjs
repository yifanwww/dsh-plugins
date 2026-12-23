import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const chrome = (() => {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
          path.join(process.env.LOCALAPPDATA ?? '', 'Google\\Chrome\\Application\\chrome.exe'),
          'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        ]
      : process.platform === 'darwin'
        ? [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
          ]
        : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'];
  const found = candidates.find((candidate) => candidate !== '' && existsSync(candidate));
  if (found === undefined) {
    throw new Error('Chrome or Chromium was not found. Set CHROME_PATH to a Chromium-based browser executable.');
  }
  return found;
})();
if (!existsSync(path.join(here, 'dist', 'bundle.js'))) {
  throw new Error('The demo bundle is missing. Run "node demo/build.mjs" (or the package demo script) first.');
}
const profile = await mkdtemp(path.join(tmpdir(), 'dsh-git-history-demo-'));
const data = path.join(here, 'data');
const shots = path.join(here, 'shots');
const fixtures = JSON.parse(await readFile(path.join(data, 'fixtures.json'), 'utf8'));
const expectedTags = fixtures.tags.refs.tags.map((tag) => tag.name);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await mkdir(shots, { recursive: true });

const child = spawn(
  chrome,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    '--metrics-recording-only',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--window-size=1280,1000',
    'about:blank',
  ],
  { stdio: 'ignore', windowsHide: true },
);

let ws;
try {
  const portFile = path.join(profile, 'DevToolsActivePort');
  let lines;
  for (let attempt = 0; attempt < 150; attempt += 1) {
    try {
      lines = (await readFile(portFile, 'utf8')).trim().split(/\r?\n/);
      if (lines.length >= 2 && lines[0] !== '') break;
    } catch {
      // Chrome is still starting.
    }
    await sleep(100);
  }
  if (!lines || lines.length < 2) throw new Error('Chrome did not expose its debugging port');
  const targets = await (await fetch(`http://127.0.0.1:${lines[0]}/json/list`)).json();
  const target = targets.find((entry) => entry.type === 'page');
  if (!target) throw new Error('No page target');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error('DevTools socket failed to open')), { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const waiters = new Map();
  let pageErrors = [];

  const onEvent = (method, params) => {
    if (method === 'Runtime.exceptionThrown') {
      const details = params.exceptionDetails;
      pageErrors.push(details.exception?.description ?? details.text);
    }
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      pageErrors.push(params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '));
    }
    const queue = waiters.get(method);
    if (queue && queue.length > 0) {
      const waiter = queue.shift();
      clearTimeout(waiter.timer);
      waiter.resolve(params);
    }
  };
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== undefined) {
      const entry = pending.get(message.id);
      if (entry) {
        pending.delete(message.id);
        if (message.error) entry.reject(new Error(`${entry.method}: ${message.error.message}`));
        else entry.resolve(message.result);
      }
    } else if (message.method) {
      onEvent(message.method, message.params);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId;
      nextId += 1;
      pending.set(id, { resolve, reject, method });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const waitEvent = (method, timeout = 20000) =>
    new Promise((resolve, reject) => {
      const queue = waiters.get(method) ?? [];
      waiters.set(method, queue);
      const waiter = {
        resolve,
        timer: setTimeout(() => {
          const index = queue.indexOf(waiter);
          if (index >= 0) queue.splice(index, 1);
          reject(new Error(`Timed out waiting for ${method}`));
        }, timeout),
      };
      queue.push(waiter);
    });
  const evaluate = async (expression) => {
    const response = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (response.exceptionDetails) {
      throw new Error(
        `Page evaluation failed: ${response.exceptionDetails.exception?.description ?? response.exceptionDetails.text}`,
      );
    }
    return response.result.value;
  };
  const waitFor = (expression, timeout = 15000) =>
    evaluate(`new Promise((resolve) => {
      const started = Date.now();
      const check = () => {
        let value = false;
        try { value = (${expression}); } catch {}
        if (value) resolve(true);
        else if (Date.now() - started > ${timeout}) resolve(false);
        else setTimeout(check, 50);
      };
      check();
    })`);
  const settle = () =>
    evaluate(
      'new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 150))))',
    );
  const shot = async (name, clip) => {
    const args = { format: 'png', fromSurface: true };
    if (clip) args.clip = { ...clip, scale: clip.scale ?? 1 };
    const result = await send('Page.captureScreenshot', args);
    await writeFile(path.join(shots, `${name}.png`), Buffer.from(result.data, 'base64'));
  };
  const metrics = () =>
    evaluate(`(() => {
      const list = document.querySelector('.dsh-plugin-git-history-commits');
      const svg = list?.querySelector('.dsh-plugin-git-history-graph');
      const circles = [...(svg?.querySelectorAll('circle') ?? [])];
      const anchors = [...(list?.querySelectorAll('[data-graph-anchor]') ?? [])];
      const listTop = list ? list.getBoundingClientRect().top + list.clientTop : 0;
      let maxDelta = 0, missing = 0;
      for (const anchor of anchors) {
        const index = Number(anchor.dataset.graphAnchor);
        const circle = circles[index];
        if (!circle) { missing += 1; continue; }
        const delta = Math.abs(Number(circle.getAttribute('cy')) - (anchor.getBoundingClientRect().top - listTop));
        if (delta > maxDelta) maxDelta = delta;
      }
      const content = document.querySelector('.dsh-plugin-git-history-content');
      const rows = [...document.querySelectorAll('.dsh-plugin-git-history-commit')];
      const overflowIndicators = [
        ...document.querySelectorAll('.dsh-plugin-git-history-commit-ref-overflow'),
      ];
      const refOverflowBalanced = overflowIndicators.every((indicator) => {
        const container = indicator.closest('.dsh-plugin-git-history-commit-refs');
        const chips = [...(container?.querySelectorAll('[data-commit-ref]') ?? [])];
        const containerRight = container?.getBoundingClientRect().right ?? 0;
        const visible = chips.filter(
          (chip) =>
            getComputedStyle(chip).opacity !== '0' && chip.getBoundingClientRect().right <= containerRight + 0.5,
        ).length;
        return Number(indicator.textContent.slice(1)) === chips.length - visible;
      });
      const refOverflowClear = overflowIndicators.every((indicator) => {
        const container = indicator.closest('.dsh-plugin-git-history-commit-refs');
        const indicatorLeft = indicator.getBoundingClientRect().left;
        return [...(container?.querySelectorAll('[data-commit-ref]') ?? [])]
          .filter(
            (chip) =>
              getComputedStyle(chip).opacity !== '0' &&
              chip.getBoundingClientRect().right <= container.getBoundingClientRect().right + 0.5,
          )
          .every((chip) => chip.getBoundingClientRect().right <= indicatorLeft + 0.5);
      });
      const referenceList = document.querySelector('.dsh-plugin-git-history-commit-ref-list');
      const referenceListBox = referenceList?.getBoundingClientRect();
      const expandedReferences = [...(referenceList?.querySelectorAll('[data-commit-ref]') ?? [])].map(
        (chip) => chip.textContent,
      );
      const expandedReferencesFit =
        referenceListBox === undefined ||
        [...(referenceList?.querySelectorAll('[data-commit-ref]') ?? [])].every((chip) => {
          const box = chip.getBoundingClientRect();
          return box.left >= referenceListBox.left - 0.5 && box.right <= referenceListBox.right + 0.5;
        });
      const subjectWeight = (row) =>
        row ? getComputedStyle(row.querySelector('.dsh-plugin-git-history-commit-subject')).fontWeight : null;
      const currentRow = rows.find((row) => row.dataset.current === 'true');
      const otherRow = rows.find((row) => row.dataset.current !== 'true' && row.dataset.expanded !== 'true');
      const expandedRow = rows.find((row) => row.dataset.expanded === 'true');
      const more = document.querySelector('.dsh-plugin-git-history-more');
      return {
        rows: rows.length,
        currentRows: rows.filter((row) => row.dataset.current === 'true').length,
        currentWeight: subjectWeight(currentRow),
        otherWeight: subjectWeight(otherRow),
        hashLengths: [
          ...new Set(
            [...document.querySelectorAll('.dsh-plugin-git-history-commit-hash')].map((el) => el.textContent.length),
          ),
        ],
        firstDate: document.querySelector('.dsh-plugin-git-history-commit-date')?.textContent ?? null,
        chevrons: document.querySelectorAll('.dsh-plugin-git-history-commit-chevron').length,
        expandedBackground: expandedRow ? getComputedStyle(expandedRow).backgroundColor : null,
        collapsedBackground: otherRow ? getComputedStyle(otherRow).backgroundColor : null,
        paths: svg?.querySelectorAll('path').length ?? 0,
        vertices: circles.length,
        laneCount: new Set(circles.map((circle) => circle.getAttribute('cx'))).size,
        listHeight: list?.clientHeight ?? 0,
        svgHeight: Number(svg?.getAttribute('height') ?? 0),
        svgWidth: Number(svg?.getAttribute('width') ?? 0),
        gutter: list ? getComputedStyle(list).getPropertyValue('--dsh-plugin-git-history-gutter').trim() : '',
        maxDelta: Math.round(maxDelta * 100) / 100,
        missing,
        heads: svg?.querySelectorAll('circle[data-head=true]').length ?? 0,
        expanded: svg?.querySelectorAll('circle[data-expanded=true]').length ?? 0,
        contentScrollHeight: content?.scrollHeight ?? 0,
        contentScrollTop: content?.scrollTop ?? 0,
        moreButtons: more ? more.querySelectorAll('button').length : 0,
        moreStatus: document.querySelector('.dsh-plugin-git-history-more-status')?.textContent ?? null,
        allLoaded: document.querySelector('.dsh-plugin-git-history-list-note')?.textContent ?? null,
        requests: window.__graphHarness?.calls?.length ?? 0,
        clipped: svg?.getAttribute('data-clipped') ?? null,
        refOverflow: overflowIndicators.map((indicator) => indicator.textContent),
        refOverflowBalanced,
        refOverflowClear,
        expandedReferences,
        expandedReferencesFit,
        width: innerWidth,
        height: innerHeight,
      };
    })()`);

  await send('Page.enable');
  await send('Runtime.enable');

  const scenarios = [
    { fixture: 'branchy', theme: 'light', width: 1280, height: 1000, autoFill: true },
    { fixture: 'branchy', theme: 'dark', width: 1280, height: 1000 },
    { fixture: 'linear', theme: 'light', width: 1280, height: 900, autoLoadPages: 1 },
    { fixture: 'tags', theme: 'light', width: 1280, height: 900 },
    { fixture: 'tags', theme: 'dark', width: 1280, height: 900 },
    { fixture: 'tags', theme: 'light', width: 420, height: 900 },
    { fixture: 'wide', theme: 'light', width: 1280, height: 900 },
    { fixture: 'wide', theme: 'dark', width: 1280, height: 900 },
    { fixture: 'branchy', theme: 'light', width: 760, height: 900, autoLoadPages: 1 },
    { fixture: 'wide', theme: 'light', width: 760, height: 900 },
    { fixture: 'branchy', theme: 'light', width: 420, height: 900 },
    { fixture: 'wide', theme: 'light', width: 420, height: 900 },
  ];
  const results = [];

  for (const scenario of scenarios) {
    const { fixture, theme, width, height } = scenario;
    pageErrors = [];
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const url = pathToFileURL(path.join(here, 'index.html'));
    url.searchParams.set('fixture', fixture);
    url.searchParams.set('theme', theme);
    const loaded = waitEvent('Page.loadEventFired');
    await send('Page.navigate', { url: url.href });
    await loaded;
    const ready = await waitFor(
      `document.querySelector('.dsh-plugin-git-history-commits') && document.querySelector('.dsh-plugin-git-history-graph circle')`,
    );
    if (!ready) throw new Error(`${fixture}/${theme}/${width}: graph did not render: ${pageErrors.join(' | ')}`);
    await settle();

    const name = `${fixture}-${theme}-${width}`;
    const initial = await metrics();
    if (initial.moreButtons !== 0) throw new Error(`${name}: a manual load-more button is rendered`);
    if (scenario.autoFill && (initial.allLoaded === null || initial.requests < 2)) {
      throw new Error(`${name}: the end of the first page did not automatically load the next page`);
    }
    if (
      fixture === 'tags' &&
      (initial.refOverflow.length === 0 || !initial.refOverflowBalanced || !initial.refOverflowClear)
    ) {
      throw new Error(`${name}: the reference overflow indicator does not match the hidden chips`);
    }
    await shot(name);

    if (fixture === 'tags' && theme === 'light' && width === 1280) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: 420,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await settle();
      const narrow = await metrics();
      if (narrow.refOverflow.length === 0 || !narrow.refOverflowBalanced || !narrow.refOverflowClear) {
        throw new Error(`${name}: narrowing the view does not update the reference overflow`);
      }
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await settle();
      const restored = await metrics();
      if (
        restored.refOverflow.length === 0 ||
        !restored.refOverflowBalanced ||
        !restored.refOverflowClear ||
        JSON.stringify(restored.refOverflow) !== JSON.stringify(initial.refOverflow)
      ) {
        throw new Error(`${name}: widening the view does not restore the reference overflow`);
      }
    }

    if (fixture === 'branchy' && width === 1280) {
      // Show the part of the history where the parallel lanes and merges are visible.
      await evaluate(`(() => {
        const content = document.querySelector('.dsh-plugin-git-history-content');
        const row = document.querySelectorAll('.dsh-plugin-git-history-commit')[11];
        if (content && row) content.scrollTop += row.getBoundingClientRect().top - content.getBoundingClientRect().top - 16;
      })()`);
      await settle();
      await shot(`${name}-branches`);
      await evaluate(`document.querySelector('.dsh-plugin-git-history-content').scrollTop = 0`);
      await settle();
    }

    // Open a commit with children to prove the rail stays aligned across the details block.
    await evaluate(`document.querySelectorAll('.dsh-plugin-git-history-commit-summary')[1]?.click()`);
    await settle();
    const expanded = await metrics();
    if (
      fixture === 'tags' &&
      (JSON.stringify(expanded.expandedReferences) !== JSON.stringify(expectedTags) || !expanded.expandedReferencesFit)
    ) {
      throw new Error(`${name}: expanding the commit did not show every reference`);
    }
    await shot(`${name}-expanded`);
    await evaluate(`document.querySelectorAll('.dsh-plugin-git-history-commit-summary')[1]?.click()`);
    await settle();

    let afterLoadMore = null;
    if (scenario.autoLoadPages) {
      for (let page = 1; page <= scenario.autoLoadPages; page += 1) {
        const before = await metrics();
        await evaluate(`(() => {
          const content = document.querySelector('.dsh-plugin-git-history-content');
          if (content) content.scrollTop = content.scrollHeight;
        })()`);
        const moreDone = await waitFor(
          `document.querySelectorAll('.dsh-plugin-git-history-commit').length > ${before.rows}`,
          30000,
        );
        if (!moreDone) {
          throw new Error(`${name}: scrolling to the last commit did not load page ${page}: ${pageErrors.join(' | ')}`);
        }
        await settle();
        const after = await metrics();
        if (after.requests <= before.requests) throw new Error(`${name}: scrolling did not request another page`);
        if (after.moreButtons !== 0) throw new Error(`${name}: a manual load-more button is rendered`);
        afterLoadMore = after;
      }
      // Show the join between page one and page two.
      await evaluate(`(() => {
        const content = document.querySelector('.dsh-plugin-git-history-content');
        const row = document.querySelectorAll('.dsh-plugin-git-history-commit')[${initial.rows - 3}];
        if (content && row) content.scrollTop += row.getBoundingClientRect().top - content.getBoundingClientRect().top - 20;
      })()`);
      await settle();
      await shot(`${name}-loadmore-join`);
      await evaluate(`document.querySelector('.dsh-plugin-git-history-content').scrollTop = 0`);
      await settle();
      if (afterLoadMore.allLoaded === null) throw new Error(`${name}: all commits did not finish loading`);
    }

    if (pageErrors.length > 0) throw new Error(`${name}: page errors: ${pageErrors.join(' | ')}`);
    results.push({ ...scenario, initial, expanded, afterLoadMore });
    console.log(
      name,
      JSON.stringify(initial),
      'expanded',
      JSON.stringify(expanded),
      afterLoadMore ? `more ${JSON.stringify(afterLoadMore)}` : '',
    );
  }

  await writeFile(path.join(data, 'metrics.json'), JSON.stringify(results, null, 2));
  console.log(`Saved ${results.length} scenarios to ${shots}`);
} finally {
  try {
    ws?.send(JSON.stringify({ id: 999999, method: 'Browser.close' }));
  } catch {
    // Closing the browser is best-effort cleanup.
  }
  if (child.exitCode === null) await Promise.race([once(child, 'exit'), sleep(2500)]);
  if (child.exitCode === null) child.kill();
  await sleep(200);
  try {
    ws?.close();
  } catch {
    // The browser already closed the socket.
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
}
