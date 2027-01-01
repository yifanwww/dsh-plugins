import { afterEach, expect, test } from 'vitest';
import { inspectFilePreview, refreshFileSurface, resolveFilePreviewTarget } from '../file-preview.js';
import { resolveFindTarget } from '../target.js';
import { collectSearchBlocks, findMatchesInBlocks } from '../text-search.js';
import {
  addFilePreview,
  codePreview,
  FILE_URL,
  filePreviewMarkup,
  flowRow,
  plainTextPreview,
  setupConversation,
  setupFilePreview,
} from './fixtures.js';

afterEach(() => {
  document.body.innerHTML = '';
});

test('resolves plain text and its partial state', () => {
  const { preview, body } = setupFilePreview(plainTextPreview(['first needle', 'second needle']), {
    path: 'C:\\work\\notes.md',
    partial: true,
  });
  const resolution = inspectFilePreview(preview);
  if (resolution.kind !== 'surface') throw new Error('plain text preview was not searchable');
  expect(resolution.surface).toMatchObject({
    kind: 'file',
    frame: preview,
    content: preview.querySelector('[data-textpreview-plain]'),
    viewport: body,
    scroller: body,
    composer: null,
    partial: true,
    id: FILE_URL,
  });
  expect(findMatchesInBlocks(collectSearchBlocks(resolution.surface.content, null), 'needle')).toHaveLength(2);
});

test('uses the Code content root and its inner scroller, excluding the toolbar', () => {
  const { preview } = setupFilePreview(codePreview(['const needle = 1;', '// needle again']));
  const resolution = inspectFilePreview(preview);
  if (resolution.kind !== 'surface') throw new Error('code preview was not searchable');
  const content = preview.querySelector('[data-code-block-content]');
  expect(resolution.surface.content).toBe(content);
  expect(resolution.surface.scroller).toBe(content);
  expect(resolution.surface.viewport).toBe(content);
  const blocks = collectSearchBlocks(resolution.surface.content, null);
  expect(findMatchesInBlocks(blocks, 'needle')).toHaveLength(2);
  expect(findMatchesInBlocks(blocks, 'TypeScript')).toEqual([]);
  expect(findMatchesInBlocks(blocks, 'Copy')).toEqual([]);
  expect(findMatchesInBlocks(blocks, '1;//')).toEqual([]);
});

test('searches Markdown prose and code blocks without their copy controls', () => {
  const { preview, body } = setupFilePreview(
    [
      '<div data-document-markdown>',
      '<h1>Needle heading</h1>',
      '<p>Needle <strong>needle</strong></p>',
      '<div class="md-code-block"><button type="button">Copy</button>',
      '<div data-code-block-content><pre><code>const needle = 1;</code></pre></div></div>',
      '</div>',
    ].join(''),
  );
  const resolution = inspectFilePreview(preview);
  if (resolution.kind !== 'surface') throw new Error('Markdown preview was not searchable');
  expect(resolution.surface.content).toBe(preview.querySelector('[data-document-markdown]'));
  expect(resolution.surface.scroller).toBe(body);
  const blocks = collectSearchBlocks(resolution.surface.content, null);
  expect(findMatchesInBlocks(blocks, 'needle')).toHaveLength(4);
  expect(findMatchesInBlocks(blocks, 'Copy')).toEqual([]);
  expect(findMatchesInBlocks(blocks, 'headingneedle')).toEqual([]);
});

test('does not claim PDF-like previews or a native CodeMirror preview', () => {
  const { preview } = setupFilePreview('<div data-pdf-preview><canvas></canvas></div>');
  expect(inspectFilePreview(preview)).toEqual({ kind: 'none' });

  const native = setupFilePreview(
    '<div data-code-preview><div class="cm-editor"><div class="cm-content" contenteditable="true">needle</div></div></div>',
  );
  expect(inspectFilePreview(native.preview)).toEqual({ kind: 'native' });

  native.preview.setAttribute('hidden', '');
  expect(inspectFilePreview(native.preview)).toEqual({ kind: 'none' });

  const viewer = setupFilePreview(
    '<div data-code-viewer><div class="cm-editor"><div class="cm-content" contenteditable="true">needle</div></div></div>',
  );
  expect(inspectFilePreview(viewer.preview)).toEqual({ kind: 'native' });
});

test('resolves a preview from its content, its pane or right-sidebar chrome', () => {
  const { preview, body, pane } = setupFilePreview(plainTextPreview(['needle']));
  const rightbar = preview.closest<HTMLElement>('[data-rightbar-col]');
  if (rightbar === null) throw new Error('test fixture did not create the right sidebar');
  for (const element of [body, pane, rightbar]) {
    const resolution = resolveFilePreviewTarget(element, rightbar);
    expect(resolution).toMatchObject({ kind: 'surface', surface: { frame: preview } });
  }
});

test('does not fall through from an active non-preview pane to another pane', () => {
  document.body.innerHTML = [
    '<div data-rightbar-col>',
    '<section data-dockkit-pane="terminal" data-dockkit-pane-active><div class="xterm"></div></section>',
    '<section data-dockkit-pane="file">',
    filePreviewMarkup(plainTextPreview(['needle'])),
    '</section>',
    '</div>',
  ].join('');
  const rightbar = document.querySelector<HTMLElement>('[data-rightbar-col]');
  const terminalPane = rightbar?.querySelector<HTMLElement>('[data-dockkit-pane="terminal"]');
  if (rightbar === null || terminalPane === null || terminalPane === undefined) {
    throw new Error('test fixture did not create the two panes');
  }
  expect(resolveFilePreviewTarget(terminalPane, rightbar)).toEqual({ kind: 'none' });
  expect(resolveFilePreviewTarget(rightbar, rightbar)).toEqual({ kind: 'none' });
  expect(resolveFindTarget(terminalPane, document)).toEqual({ kind: 'none' });
});

test('keeps right-sidebar targets out of the conversation fallback', () => {
  const { flow } = setupConversation(flowRow('m1', 'conversation text'));
  const file = addFilePreview(plainTextPreview(['file text']));
  expect(resolveFindTarget(file.pane, document)).toMatchObject({
    kind: 'surface',
    surface: { kind: 'file', frame: file.preview },
  });
  expect(resolveFindTarget(flow, document)).toMatchObject({
    kind: 'surface',
    surface: { kind: 'conversation', content: flow },
  });

  const rightbar = file.preview.closest<HTMLElement>('[data-rightbar-col]');
  if (rightbar === null) throw new Error('test fixture did not create the right sidebar');
  const terminal = document.createElement('div');
  terminal.className = 'xterm';
  rightbar.append(terminal);
  expect(resolveFindTarget(terminal, document)).toEqual({ kind: 'none' });

  const otherTool = document.createElement('button');
  rightbar.append(otherTool);
  expect(resolveFindTarget(otherTool, document)).toMatchObject({
    kind: 'surface',
    surface: { kind: 'file' },
  });
});

test('leaves the native file-preview Find in charge and ignores unsupported previews', () => {
  setupConversation(flowRow('m1', 'conversation text'));
  const native = addFilePreview(
    '<div data-code-preview><div class="cm-editor"><div class="cm-content" contenteditable="true">needle</div></div></div>',
  );
  const nativeContent = native.preview.querySelector<HTMLElement>('.cm-content');
  if (nativeContent === null) throw new Error('test fixture did not create the editor content');
  expect(resolveFindTarget(nativeContent, document)).toEqual({ kind: 'native' });

  document.body.innerHTML = filePreviewMarkup('<div data-image-preview></div>');
  const rightbar = document.createElement('div');
  rightbar.setAttribute('data-rightbar-col', '');
  rightbar.innerHTML = document.body.innerHTML;
  document.body.replaceChildren(rightbar);
  const pane = rightbar.querySelector<HTMLElement>('[data-textpreview-state="text"]');
  if (pane === null) throw new Error('test fixture did not create the image preview');
  expect(resolveFindTarget(pane, document)).toEqual({ kind: 'none' });
});

test('re-resolves partial content and rejects a replaced or different file view', () => {
  const { preview, body } = setupFilePreview(plainTextPreview(['needle']), { partial: true });
  const initial = inspectFilePreview(preview);
  if (initial.kind !== 'surface') throw new Error('plain text preview was not searchable');

  body.querySelector('[data-textpreview-more]')?.remove();
  const updated = refreshFileSurface(initial.surface);
  expect(updated).toMatchObject({ kind: 'file', partial: false, content: initial.surface.content });

  preview.setAttribute('data-textpreview-url', 'dsh-resource://file/session/session-1/OTHER.md');
  expect(refreshFileSurface(initial.surface)).toBeNull();
  preview.setAttribute('data-textpreview-url', FILE_URL);
  expect(refreshFileSurface(initial.surface)).not.toBeNull();

  preview.setAttribute('hidden', '');
  expect(refreshFileSurface(initial.surface)).toBeNull();
  preview.removeAttribute('hidden');

  body.querySelector('[data-textpreview-plain]')?.remove();
  body.innerHTML = plainTextPreview(['replacement']);
  expect(refreshFileSurface(initial.surface)).toBeNull();
});
