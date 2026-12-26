// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { collectSearchBlocks, findConversationMatches, findConversationSurface } from '../conversation.js';
import { flowRow, installRangeRects, setupConversation } from './fixtures.js';

let restoreRects: (() => void) | undefined;

afterEach(() => {
  restoreRects?.();
  restoreRects = undefined;
  document.body.innerHTML = '';
});

test('finds literal, case-insensitive text and escapes regex syntax', () => {
  const { flow } = setupConversation(flowRow('m1', 'Hello world. Use a.b, not a+b. Names: Alpha and ALPHA.'));
  expect(findConversationMatches(flow, 'HELLO').map((match) => match.range.toString())).toEqual(['Hello']);
  expect(findConversationMatches(flow, 'a.b').map((match) => match.range.toString())).toEqual(['a.b']);
  expect(findConversationMatches(flow, 'a+b').map((match) => match.range.toString())).toEqual(['a+b']);
  expect(findConversationMatches(flow, 'alpha')).toHaveLength(2);
});

test('matches across inline elements but not across paragraphs or line breaks', () => {
  const { flow } = setupConversation(
    [
      '<div data-chat-flow-key="m1"><p>Hel<strong>lo</strong> <a href="#">world</a></p></div>',
      flowRow('m2', 'foo'),
      flowRow('m3', 'bar'),
      '<div data-chat-flow-key="m4"><p>one<br>two</p></div>',
    ].join(''),
  );

  const inline = findConversationMatches(flow, 'Hello world');
  expect(inline.map((match) => match.range.toString())).toEqual(['Hello world']);
  expect(inline[0]?.range.startContainer.textContent).toBe('Hel');
  expect(inline[0]?.range.endContainer.textContent).toBe('world');

  expect(findConversationMatches(flow, 'foobar')).toEqual([]);
  expect(findConversationMatches(flow, 'one two')).toEqual([]);
  expect(findConversationMatches(flow, 'one').map((match) => match.range.toString())).toEqual(['one']);
  expect(findConversationMatches(flow, 'two').map((match) => match.range.toString())).toEqual(['two']);
});

test('ignores message chrome, hidden content and the older-history control', () => {
  const { flow } = setupConversation(
    [
      '<div data-chat-flow-key="m1">',
      '<p>Visible message</p>',
      '<button type="button">Visible message</button>',
      '<div role="button">Visible message</div>',
      '<div hidden>Visible message</div>',
      '<div style="display:none">Visible message</div>',
      '<span style="position:absolute;width:1px;height:1px;overflow:hidden">Visible message</span>',
      '<div data-chat-history>Visible message</div>',
      '<div data-find-ignore>Visible message</div>',
      '<button class="GRA1Wq_fileMention">Visible file mention</button>',
      '<button class="GRA1Wq_fileLink">Visible file link</button>',
      '<p>Visible <a href="#">message</a></p>',
      '</div>',
    ].join(''),
  );

  const matches = findConversationMatches(flow, 'visible message');
  expect(matches).toHaveLength(2);
  expect(matches.map((match) => match.range.toString())).toEqual(['Visible message', 'Visible message']);
  expect(findConversationMatches(flow, 'file mention').map((match) => match.range.toString())).toEqual([
    'file mention',
  ]);
  expect(findConversationMatches(flow, 'file link').map((match) => match.range.toString())).toEqual(['file link']);
  expect(findConversationMatches(flow, 'older')).toEqual([]);
});

test('returns non-overlapping matches in DOM order with owner-relative offsets', () => {
  const { flow } = setupConversation([flowRow('first', 'aaaa'), flowRow('second', '<span>aa</span> and aa')].join(''));
  const matches = findConversationMatches(flow, 'aa');
  expect(matches.map((match) => match.range.toString())).toEqual(['aa', 'aa', 'aa', 'aa']);
  expect(matches.map((match) => match.ownerKey)).toEqual(['first', 'first', 'second', 'second']);
  expect(matches.map((match) => match.ownerOffset)).toEqual([0, 2, 0, 7]);
  expect(matches.map((match) => match.index)).toEqual([0, 1, 2, 3]);
  expect(matches[2]?.range.startContainer.textContent).toBe('aa');
});

test('collects blocks with inline runs separated at block elements', () => {
  const { flow } = setupConversation(
    '<div data-chat-flow-key="m1"><p>Hello <strong>bold</strong></p><p>Next</p></div>',
  );
  const blocks = collectSearchBlocks(flow);
  expect(blocks.map((block) => block.text)).toContain('Hello bold');
  expect(blocks.map((block) => block.text)).toContain('Next');
  expect(blocks.find((block) => block.text === 'Hello bold')?.ownerKey).toBe('m1');
});

test('resolves the main rendered surface and reports partial history', () => {
  const { conversation, flow, scroller, composer } = setupConversation(
    `${flowRow('m1', 'Loaded message')}<div data-chat-history>Load older messages</div>`,
  );
  const surface = findConversationSurface(document);
  expect(surface).toEqual({
    conversation,
    flow,
    scroller,
    composer,
    partial: true,
  });

  flow.parentElement?.setAttribute('hidden', '');
  expect(findConversationSurface(document)).toBeNull();
});

test('does not use an unrendered conversation or one without a chat flow', () => {
  setupConversation(flowRow('m1', 'Loaded message'));
  const conversation = document.querySelector<HTMLElement>('[data-conversation-content]');
  if (conversation === null) throw new Error('test fixture did not create the conversation');
  conversation.setAttribute('style', 'display:none');
  expect(findConversationSurface(document)).toBeNull();
  conversation.removeAttribute('style');
  document.querySelector('[data-chat-flow]')?.remove();
  expect(findConversationSurface(document)).toBeNull();
});
