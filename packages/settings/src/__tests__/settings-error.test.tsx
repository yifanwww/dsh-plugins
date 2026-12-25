import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { SettingsError } from '../settings-error.js';

afterEach(cleanup);

test('announces the error message without a retry action', () => {
  render(<SettingsError message="Could not load the settings." />);

  const alert = screen.getByRole('alert');
  expect(alert.textContent).toBe('Could not load the settings.');
  expect(alert.closest('[data-tone]')?.getAttribute('data-tone')).toBe('error');
  expect(screen.queryByRole('button')).toBeNull();
});

test('renders the localized retry button and calls its handler', () => {
  const retry = vi.fn();
  render(<SettingsError message="Could not load the settings." retry={{ label: 'Retry', onClick: retry }} />);

  const button = screen.getByRole('button', { name: 'Retry' });
  expect(button.parentElement?.className).toBe('dsh-plugin-settings-row-control');
  fireEvent.click(button);
  expect(retry).toHaveBeenCalledTimes(1);
});
