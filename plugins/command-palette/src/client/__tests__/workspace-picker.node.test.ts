import { describe, expect, test } from 'vitest';
import { buildWorkspacePickerChoices, filterWorkspacePickerChoices } from '../workspace-picker.js';

describe('workspace picker choices', () => {
  test('deduplicates live workspaces and disambiguates shared names by path suffix or workspace id', () => {
    const choices = buildWorkspacePickerChoices(
      [
        { workspaceId: 'ws-alpha', title: 'Alpha', path: '/work/alpha' },
        { workspaceId: 'ws-default', title: 'default-workspace', path: '/home/me/default-workspace' },
        { workspaceId: 'ws-path', title: '   ', path: '/work/Project Beta/' },
        { workspaceId: 'ws-app-a', title: 'app', path: 'C:\\a\\app' },
        { workspaceId: 'ws-app-b', title: 'app', path: 'D:\\b\\app' },
        { workspaceId: 'ws-same-a', title: 'same', path: '/work/same' },
        { workspaceId: 'ws-same-b', title: 'same', path: '/work/same' },
        { workspaceId: 'ws-empty', title: '   ', path: '' },
        { workspaceId: '', title: 'Missing id', path: '/work/missing' },
        { workspaceId: 'ws-alpha', title: 'Duplicate', path: '/work/duplicate' },
      ],
      'Default workspace',
    );
    expect(choices.map((choice) => choice.workspaceId)).toEqual([
      'ws-alpha',
      'ws-default',
      'ws-path',
      'ws-app-a',
      'ws-app-b',
      'ws-same-a',
      'ws-same-b',
      'ws-empty',
    ]);
    expect(choices.map((choice) => choice.title)).toEqual([
      'Alpha',
      'Default workspace',
      'Project Beta',
      'app (a\\app)',
      'app (b\\app)',
      'same (ws-same-a)',
      'same (ws-same-b)',
      'ws-empty',
    ]);
    expect(choices[0]?.path).toBe('/work/alpha');
  });

  test('filters and ranks by workspace title, path and id without contacting a Host', () => {
    const choices = buildWorkspacePickerChoices(
      [
        { workspaceId: 'ws-path', title: 'Building', path: '/work/alpha' },
        { workspaceId: 'ws-exact', title: 'Alpha', path: '/work/other' },
        { workspaceId: 'ws-prefix', title: 'Alphabet', path: '/work/other' },
        { workspaceId: 'ws-beta', title: 'Beta', path: 'D:\\work\\beta' },
      ],
      'Default workspace',
    );
    expect(filterWorkspacePickerChoices(choices, '')).toBe(choices);
    expect(filterWorkspacePickerChoices(choices, '  ')).toBe(choices);
    expect(filterWorkspacePickerChoices(choices, 'alpha').map((choice) => choice.workspaceId)).toEqual([
      'ws-exact',
      'ws-prefix',
      'ws-path',
    ]);
    expect(filterWorkspacePickerChoices(choices, 'work/alpha').map((choice) => choice.workspaceId)).toEqual([
      'ws-path',
    ]);
    expect(filterWorkspacePickerChoices(choices, 'ws-beta').map((choice) => choice.workspaceId)).toEqual(['ws-beta']);
    expect(filterWorkspacePickerChoices(choices, 'BETA').map((choice) => choice.workspaceId)).toEqual(['ws-beta']);
    expect(filterWorkspacePickerChoices(choices, 'zzzz')).toEqual([]);
  });
});
