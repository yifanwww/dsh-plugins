import type { ComponentType } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import {
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CloseIcon,
  CodeIcon,
  DownloadIcon,
  EllipsisIcon,
  ExpandIcon,
  GitHubMarkIcon,
  GitHistoryIcon,
  ImageIcon,
  IssueIcon,
  MinusIcon,
  PlusIcon,
  PullRequestIcon,
  SearchIcon,
  WarningIcon,
  type IconProps,
} from '../index.js';

afterEach(cleanup);

const icons: ReadonlyArray<readonly [string, ComponentType<IconProps>]> = [
  ['CheckCircleIcon', CheckCircleIcon],
  ['ChevronDownIcon', ChevronDownIcon],
  ['ChevronUpIcon', ChevronUpIcon],
  ['CloseIcon', CloseIcon],
  ['CodeIcon', CodeIcon],
  ['DownloadIcon', DownloadIcon],
  ['EllipsisIcon', EllipsisIcon],
  ['ExpandIcon', ExpandIcon],
  ['GitHubMarkIcon', GitHubMarkIcon],
  ['GitHistoryIcon', GitHistoryIcon],
  ['ImageIcon', ImageIcon],
  ['IssueIcon', IssueIcon],
  ['MinusIcon', MinusIcon],
  ['PlusIcon', PlusIcon],
  ['PullRequestIcon', PullRequestIcon],
  ['SearchIcon', SearchIcon],
  ['WarningIcon', WarningIcon],
];

test.each(icons)('%s renders a decorative 16px currentColor SVG', (_name, Icon) => {
  const { container } = render(<Icon />);
  const svg = container.querySelector('svg');

  expect(svg).not.toBeNull();
  expect(svg?.getAttribute('width')).toBe('16');
  expect(svg?.getAttribute('height')).toBe('16');
  expect(svg?.getAttribute('viewBox')).toBeTruthy();
  expect(svg?.getAttribute('aria-hidden')).toBe('true');
  expect(svg?.getAttribute('focusable')).toBe('false');
  expect(svg?.querySelector('title, text')).toBeNull();
  expect(svg?.querySelector('path, circle, rect')).not.toBeNull();
  expect(container.innerHTML).toContain('currentColor');
});

test('custom size and className pass through to the root SVG', () => {
  const { container } = render(<GitHistoryIcon size={48} className="plugin-mark" />);
  const svg = container.querySelector('svg');

  expect(svg?.getAttribute('width')).toBe('48');
  expect(svg?.getAttribute('height')).toBe('48');
  expect(svg?.getAttribute('class')).toBe('plugin-mark');
});

test('issue and pull-request icons remain distinct', () => {
  const issue = render(<IssueIcon />);
  const issueMarkup = issue.container.innerHTML;
  cleanup();
  const pull = render(<PullRequestIcon />);

  expect(pull.container.innerHTML).not.toBe(issueMarkup);
});
