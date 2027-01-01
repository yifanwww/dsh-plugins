import { describe, expect, test, vi } from 'vitest';
import { PaletteController, initialInputForMode, paletteModeForInput } from '../palette-controller.js';

describe('PaletteController', () => {
  test('opens in the requested mode with its initial input and switches modes with a new request', () => {
    expect(initialInputForMode('sessions')).toBe('');
    expect(initialInputForMode('commands')).toBe('>');
    expect(paletteModeForInput('>plugins')).toBe('commands');
    expect(paletteModeForInput('plugins')).toBe('sessions');

    const palette = new PaletteController();
    const listener = vi.fn();
    const unsubscribe = palette.subscribe(listener);
    expect(palette.getSnapshot()).toMatchObject({
      open: false,
      mode: 'sessions',
      initialInput: '',
    });
    expect(palette.open()).toBe(true);
    expect(palette.open('commands')).toBe(false);
    const sessions = palette.getSnapshot();
    expect(sessions).toMatchObject({ open: true, mode: 'sessions', initialInput: '' });

    expect(palette.switchMode('commands')).toBe(true);
    const commands = palette.getSnapshot();
    expect(commands).toMatchObject({ open: true, mode: 'commands', initialInput: '>' });
    expect(commands.requestId).toBeGreaterThan(sessions.requestId);

    palette.setMode('sessions');
    expect(palette.getSnapshot()).toMatchObject({
      open: true,
      mode: 'sessions',
      initialInput: '>',
      requestId: commands.requestId,
    });
    const edited = palette.getSnapshot();
    palette.setMode('sessions');
    expect(palette.getSnapshot()).toBe(edited);

    palette.close();
    expect(palette.getSnapshot()).toMatchObject({
      open: false,
      mode: 'sessions',
      initialInput: '',
    });
    expect(listener).toHaveBeenCalledTimes(4);

    expect(palette.switchMode('commands')).toBe(true);
    expect(listener).toHaveBeenCalledTimes(5);
    expect(palette.getSnapshot()).toMatchObject({
      open: true,
      mode: 'commands',
      initialInput: '>',
    });
    expect(palette.switchMode('commands')).toBe(false);

    unsubscribe();
    palette.dispose();
    expect(palette.getSnapshot().open).toBe(false);
  });
});
