import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { SettingsCard } from '../settings-card.js';

afterEach(cleanup);

test('folds its body and wires the heading to it', () => {
  render(
    <SettingsCard title="Example settings">
      <p>Body</p>
    </SettingsCard>,
  );

  const header = screen.getByRole('button', { name: 'Example settings' });
  const body = document.getElementById(header.getAttribute('aria-controls') ?? '');
  expect(body).not.toBeNull();
  expect(header.getAttribute('aria-expanded')).toBe('false');
  expect(body?.hidden).toBe(true);
  expect(body?.textContent).toBe('Body');

  fireEvent.click(header);
  expect(header.getAttribute('aria-expanded')).toBe('true');
  expect(body?.hidden).toBe(false);

  fireEvent.click(header);
  expect(header.getAttribute('aria-expanded')).toBe('false');
  expect(body?.hidden).toBe(true);
});

test('keeps a stateful body mounted while folded', () => {
  function Counter() {
    const [count, setCount] = useState(0);
    return (
      <button type="button" onClick={() => setCount((value) => value + 1)}>
        {count}
      </button>
    );
  }
  render(
    <SettingsCard title="Example settings">
      <Counter />
    </SettingsCard>,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Example settings' }));
  fireEvent.click(screen.getByRole('button', { name: '0' }));
  expect(screen.getByRole('button', { name: '1' })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Example settings' }));
  fireEvent.click(screen.getByRole('button', { name: 'Example settings' }));
  expect(screen.getByRole('button', { name: '1' })).toBeTruthy();
});

test('gives each card its own body id', () => {
  render(
    <>
      <SettingsCard title="First">
        <p>One</p>
      </SettingsCard>
      <SettingsCard title="Second">
        <p>Two</p>
      </SettingsCard>
    </>,
  );

  const first = screen.getByRole('button', { name: 'First' }).getAttribute('aria-controls');
  const second = screen.getByRole('button', { name: 'Second' }).getAttribute('aria-controls');
  expect(first).toBeTruthy();
  expect(second).toBeTruthy();
  expect(first).not.toBe(second);
});
