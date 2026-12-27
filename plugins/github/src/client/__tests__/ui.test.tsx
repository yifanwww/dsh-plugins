import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { PageHeader } from '../ui.js';

const t = (key: string): string => key;

afterEach(cleanup);

test('uses the DSH refresh and loading glyphs in the GitHub header', () => {
  const { rerender } = render(<PageHeader t={t} onRefresh={vi.fn()} />);

  const idle = screen.getByRole('button', { name: 'refresh' });
  expect(idle.querySelector('[data-icon="refresh"]')).not.toBeNull();

  rerender(<PageHeader t={t} onRefresh={vi.fn()} refreshing />);
  const loading = screen.getByRole('button', { name: 'refreshing' });
  expect(loading.getAttribute('aria-busy')).toBe('true');
  expect(loading.querySelector('[data-icon="loading"]')).not.toBeNull();
});
