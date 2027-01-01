import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { PageHeader } from '../ui.js';

const t = (key: string): string => key;
const workspace = { id: 'demo', title: 'Demo', path: '/demo', isGitRepo: true };

afterEach(cleanup);

test('uses the DSH refresh and loading glyphs in the Git History header', () => {
  const { rerender } = render(<PageHeader t={t} workspace={workspace} onRefresh={vi.fn()} />);

  const idle = screen.getByRole('button', { name: 'refresh' });
  expect(idle.querySelector('[data-icon="refresh"]')).not.toBeNull();

  rerender(<PageHeader t={t} workspace={workspace} onRefresh={vi.fn()} refreshing />);
  const loading = screen.getByRole('button', { name: 'refreshing' });
  expect(loading.getAttribute('aria-busy')).toBe('true');
  expect(loading.querySelector('[data-icon="loading"]')).not.toBeNull();
});
