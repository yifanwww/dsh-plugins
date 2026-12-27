import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { SettingsPanel } from '../settings-panel.js';
import { SettingsRow } from '../settings-row.js';

afterEach(cleanup);

test('renders its settings content in one block without adding a form landmark', () => {
  const { container } = render(
    <SettingsPanel>
      <SettingsRow title="Theme">
        <select aria-label="Theme" />
      </SettingsRow>
      <p role="status">Loading settings…</p>
    </SettingsPanel>,
  );

  expect(screen.getByText('Theme')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toBe('Loading settings…');
  expect(screen.queryByRole('form')).toBeNull();
  expect(container.firstElementChild?.tagName).toBe('DIV');
});
