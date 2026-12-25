import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';

test('host.js has no runtime import of the private helper package', async () => {
  const source = await readFile(new URL('../lib/host/index.js', import.meta.url), 'utf8');
  expect(source).not.toContain('@dshai/host-http');
});
