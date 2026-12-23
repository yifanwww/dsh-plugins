// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ComponentType, ReactNode } from 'react';
import { apply } from '../src/client';

interface SlotProps {
  t?: (key: string) => string;
  renderSlot(name: string, props: Record<string, unknown>): ReactNode;
}

function capturedPage(): { Page: ComponentType<SlotProps>; contribute: () => () => void } {
  let Page: ComponentType<SlotProps> | undefined;
  let contribute: (() => () => void) | undefined;
  const ctx: Parameters<typeof apply>[0] = {
    effect(callback) {
      callback();
    },
    provide(_name, value) {
      contribute = value.contribute;
    },
    locale: {
      register: () => () => {},
      bind: () => (key) => key,
    },
    slots: {
      inject(_owner, callback) {
        callback();
        return () => {};
      },
      register(options, component) {
        if (options.name === 'settings.section') Page = component as unknown as ComponentType<SlotProps>;
        return () => {};
      },
    },
  };
  apply(ctx);
  if (contribute === undefined) throw new Error('the plugin must provide pluginSettings');
  contribute();
  if (Page === undefined) throw new Error('a claim must register the settings section');
  return { Page, contribute };
}

afterEach(cleanup);

test('paints the Plugins heading and the card outlet with real React', () => {
  const { Page } = capturedPage();
  const renderSlot = vi.fn((name: string) =>
    name === 'settings.plugins.card' ? <p data-testid="contributed-card">Contributed card</p> : null,
  );
  render(<Page t={(key) => (key === 'nav' ? 'Plugins' : key)} renderSlot={renderSlot} />);

  expect(screen.getByRole('heading', { level: 2, name: 'Plugins' })).toBeTruthy();
  expect(screen.getByTestId('contributed-card').textContent).toBe('Contributed card');
  expect(renderSlot).toHaveBeenCalledWith('settings.plugins.card', {});
  expect(document.querySelector('.dsh-plugin-settings-plugins-cards')?.textContent).toBe('Contributed card');
});
