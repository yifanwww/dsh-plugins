import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { SettingsRow } from '../settings-row.js';

afterEach(cleanup);

test('renders a title, description and right-hand control', () => {
  render(
    <SettingsRow title="Initial load" description="Commits loaded first." descriptionId="initial-hint">
      <input aria-label="Initial load size" />
    </SettingsRow>,
  );

  const title = screen.getByText('Initial load');
  expect(title.tagName).toBe('SPAN');
  expect(title.className).toBe('dsh-plugin-settings-row-title');

  const description = document.getElementById('initial-hint');
  expect(description?.tagName).toBe('SPAN');
  expect(description?.className).toBe('dsh-plugin-settings-row-description');
  expect(description?.textContent).toBe('Commits loaded first.');

  const control = screen.getByRole('textbox');
  expect(control.parentElement?.className).toBe('dsh-plugin-settings-row-control');
});

test('renders the title as a label when htmlFor is set', () => {
  render(
    <SettingsRow title="Page size" htmlFor="page-size">
      <input id="page-size" />
    </SettingsRow>,
  );

  const title = screen.getByText('Page size');
  expect(title.tagName).toBe('LABEL');
  expect(screen.getByLabelText('Page size')).toBe(screen.getByRole('textbox'));
});

test('renders optional feedback and a description-only row', () => {
  const { rerender } = render(
    <SettingsRow
      title="Test notification"
      description="Send a test."
      feedback={<span role="status">Test notification sent.</span>}
    >
      <button type="button">Send</button>
    </SettingsRow>,
  );

  expect(screen.getByRole('status').textContent).toBe('Test notification sent.');
  expect(screen.getByRole('status').parentElement?.getAttribute('data-tone')).toBe('note');
  expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy();

  rerender(<SettingsRow title="Test notification" feedback="Could not send." feedbackTone="error" />);
  expect(screen.getByText('Could not send.').closest('[data-tone]')?.getAttribute('data-tone')).toBe('error');

  rerender(<SettingsRow description="System notifications are not allowed yet." />);
  expect(screen.queryByText('Test notification')).toBeNull();
  expect(screen.getByText('System notifications are not allowed yet.')).toBeTruthy();
});
