import { expect, test, vi } from 'vitest';

import { copyDiagramImage, diagramImageLayout, prepareDiagramSvg } from '../diagram-image.js';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><text>diagram</text></svg>';

test('sizes the exported bitmap at double resolution with breathing room', () => {
  expect(diagramImageLayout(SVG, 400)).toEqual({
    diagramWidth: 400,
    diagramHeight: 200,
    padding: 16,
    scale: 2,
    width: 864,
    height: 464,
  });
  expect(diagramImageLayout(SVG, undefined)).toEqual({
    diagramWidth: 400,
    diagramHeight: 200,
    padding: 16,
    scale: 2,
    width: 864,
    height: 464,
  });
  expect(diagramImageLayout(SVG, 400, { scale: 1, padding: 0 })).toEqual({
    diagramWidth: 400,
    diagramHeight: 200,
    padding: 0,
    scale: 1,
    width: 400,
    height: 200,
  });
  expect(diagramImageLayout('<svg><text>no viewBox</text></svg>', 400)).toBeUndefined();
});

test('clamps the export scale to the browser canvas edge limit', () => {
  const huge = '<svg viewBox="0 0 10000 5000"></svg>';
  const layout = diagramImageLayout(huge, 10000);
  expect(layout).toBeDefined();
  expect(layout?.scale).toBeCloseTo(16384 / 10032);
  expect(layout?.width).toBe(16384);
  expect(layout?.height).toBeLessThanOrEqual(16384);
});

test('prepares an SVG root with explicit dimensions and no responsive max-width', () => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20" width="100%" style="max-width: 40px; color: red;">' +
    '<text>hello</text></svg>';
  const prepared = prepareDiagramSvg(svg, 40, 20);

  expect(prepared).toContain('xmlns="http://www.w3.org/2000/svg"');
  expect(prepared).toContain('width="40"');
  expect(prepared).toContain('height="20"');
  expect(prepared).toContain('color: red');
  expect(prepared).not.toContain('max-width');
  expect(prepared).not.toContain('width="100%"');
  expect(prepared).toContain('<text>hello</text>');
});

test('rejects malformed SVG markup instead of exporting a broken image', () => {
  expect(() => prepareDiagramSvg('<svg><text>unclosed</svg>', 40, 20)).toThrow('could not be parsed');
  expect(() => prepareDiagramSvg('<div>not an svg</div>', 40, 20)).toThrow('could not be parsed');
});

test('reports image clipboard support as unavailable in environments without ClipboardItem', async () => {
  vi.stubGlobal('ClipboardItem', undefined);
  await expect(copyDiagramImage({ svg: SVG, width: 400 })).rejects.toThrow('not supported');
  vi.unstubAllGlobals();
});
