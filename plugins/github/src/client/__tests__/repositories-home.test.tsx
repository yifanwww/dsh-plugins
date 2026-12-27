import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { en } from '../locales.js';
import { RepositoriesHome } from '../repositories-home.js';
import type { PluginState, Translate } from '../types.js';

const t: Translate = (key) => en[key] ?? key;

function readyState(repositories: string[]): PluginState {
  return {
    configured: repositories.length > 0,
    repositories,
    gh: { status: 'ready', message: null, signIn: null },
  };
}

afterEach(cleanup);

test('opens a stored repository and removes it through the rendered controls', async () => {
  const onOpen = vi.fn();
  const onRemove = vi.fn(async () => {});
  render(
    <RepositoriesHome
      t={t}
      state={readyState(['octo/demo'])}
      onOpen={onOpen}
      onAdd={vi.fn(async () => true)}
      onRemove={onRemove}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'octo/demo' }));
  expect(onOpen).toHaveBeenCalledWith('octo/demo');

  const remove = screen.getByRole('button', { name: 'Remove octo/demo' });
  expect(remove.querySelector('[data-icon="trash"]')).not.toBeNull();
  fireEvent.click(remove);
  await waitFor(() => expect(onRemove).toHaveBeenCalledWith('octo/demo'));
});

test('submits a trimmed repository and closes the add form after success', async () => {
  const onAdd = vi.fn(async () => true);
  render(
    <RepositoriesHome t={t} state={readyState([])} onOpen={vi.fn()} onAdd={onAdd} onRemove={vi.fn(async () => {})} />,
  );

  fireEvent.click(screen.getByRole('button', { name: /Add repository/ }));
  const input = screen.getByRole('textbox', { name: 'Repository' });
  fireEvent.change(input, { target: { value: '  octo/new  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));

  await waitFor(() => expect(onAdd).toHaveBeenCalledWith('octo/new'));
  await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Repository' })).toBeNull());
});

test('keeps the add form open and shows the failure returned by the panel callback', async () => {
  const onAdd = vi.fn(async () => false);
  render(
    <RepositoriesHome
      t={t}
      state={readyState(['octo/demo'])}
      onOpen={vi.fn()}
      onAdd={onAdd}
      onRemove={vi.fn(async () => {})}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: /Add repository/ }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Repository' }), {
    target: { value: 'octo/demo' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));

  await waitFor(() => expect(onAdd).toHaveBeenCalledWith('octo/demo'));
  expect((await screen.findByRole('alert')).textContent).toBe('That repository is already stored.');
  expect(screen.getByRole('textbox', { name: 'Repository' })).toBeTruthy();
});
