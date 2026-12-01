#!/usr/bin/env node
/**
 * Render plugin icons at the sizes Plugin Manager displays them and write one
 * PNG contact sheet for design review.
 *
 *   pnpm icon-preview
 *   pnpm icon-preview composer-focus
 *   pnpm icon-preview temp/icon-a.svg temp/icon-b.svg
 *
 * Each row places one icon in a light and a dark panel: the 48px card frame
 * holding 36px artwork, the 40px row frame holding 30px artwork, and a 72px
 * enlargement. The sizes match Plugin Manager (`CARD_ARTWORK_SIZE` renders in a
 * 48px frame, `ROW_ARTWORK_SIZE` in a 40px frame); frame radius and theme
 * colors approximate its stylesheet. The sheet is written to
 * `out/icon-preview/icon-preview.png`, which git ignores.
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pluginsRoot = join(root, 'plugins');
const DEFAULT_OUT = join(root, 'out', 'icon-preview');

/** Plugin Manager's display sizes and the frame each renders inside. */
const CARD_FRAME = 48;
const CARD_ART = 36;
const ROW_FRAME = 40;
const ROW_ART = 30;
const DETAIL_ART = 72;

const FONT = 'Segoe UI, Helvetica Neue, Arial, sans-serif';
const CANVAS = '#e8eaee';
const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

const THEMES = [
  {
    key: 'light',
    page: '#f7f8fa',
    tile: '#ffffff',
    border: '#e2e4ea',
    panelBorder: '#d6d9e0',
    muted: '#7c818c',
  },
  {
    key: 'dark',
    page: '#17191d',
    tile: '#26282e',
    border: '#3a3d45',
    panelBorder: '#2e3138',
    muted: '#969ba6',
  },
];

const LAYOUT = {
  pad: 16,
  labelWidth: 150,
  panelPad: 8,
  slotGap: 14,
  panelGap: 24,
  captionHeight: 14,
  rowGap: 8,
  headerHeight: 64,
  cardRadius: 12,
  rowRadius: 8,
  panelRadius: 10,
};

const panelWidth = LAYOUT.panelPad * 2 + CARD_FRAME + LAYOUT.slotGap + ROW_FRAME + LAYOUT.slotGap + DETAIL_ART;
const panelHeight = LAYOUT.panelPad * 2 + DETAIL_ART + LAYOUT.captionHeight;
const rowHeight = panelHeight + LAYOUT.rowGap;

function fail(message, hint) {
  console.error(`icon-preview: ${message}`);
  if (hint) console.error(`\n${hint}`);
  process.exit(1);
}

function firstLine(text) {
  return (
    String(text)
      .split('\n')
      .find((line) => line.trim() !== '') ?? String(text)
  );
}

function usage() {
  return [
    'Usage: pnpm icon-preview [<plugin|file>...] [--out <dir>] [--scale <n>]',
    '',
    '  <plugin>     a directory name under plugins/; default: every plugin with an icon',
    '  <file>       any SVG, PNG, JPEG, or WebP icon; pass several to compare candidates',
    '  --out <dir>  output directory (default: out/icon-preview)',
    '  --scale <n>  render multiplier from 1 to 4 for sharper tiles and text (default: 2)',
    '',
    'The sheet shows Plugin Manager display sizes in light and dark: a 48px card',
    'frame with 36px artwork, a 40px row frame with 30px artwork, and a 72px',
    'enlargement. Example:',
    '',
    '  pnpm icon-preview composer-focus temp/bold.svg temp/quiet.svg',
  ].join('\n');
}

function requireValue(argv, index, option) {
  const value = argv[index];
  if (value === undefined || value.startsWith('-')) fail(`${option} needs a value`, usage());
  return value;
}

function parseArgs(argv) {
  const options = { outDir: DEFAULT_OUT, scale: 2, sources: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--out') options.outDir = resolve(process.cwd(), requireValue(argv, ++i, '--out'));
    else if (arg === '--scale') {
      const scale = Number(requireValue(argv, ++i, '--scale'));
      if (!Number.isInteger(scale) || scale < 1 || scale > 4) fail('--scale must be an integer from 1 to 4');
      options.scale = scale;
    } else if (arg.startsWith('-')) fail(`unknown option ${arg}`, usage());
    else options.sources.push(arg);
  }
  return options;
}

const isFile = (path) => {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
};

const isDirectory = (path) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** Resolve an export entry written as a plain string or a conditions object. */
function exportTarget(exports, key) {
  const entry = exports?.[key];
  if (typeof entry === 'string') return entry;
  if (entry !== null && typeof entry === 'object') {
    for (const condition of ['default', 'import', 'node']) {
      if (typeof entry[condition] === 'string') return entry[condition];
    }
    return Object.values(entry).find((value) => typeof value === 'string');
  }
  return undefined;
}

/** The icon file a package exports, read the same way Plugin Manager resolves it. */
function iconFile(dir) {
  const manifestPath = join(dir, 'package.json');
  if (!isFile(manifestPath)) return undefined;
  let manifest;
  try {
    manifest = readJson(manifestPath);
  } catch {
    return undefined;
  }
  const iconRel =
    exportTarget(manifest.exports, './icon') ?? (typeof manifest.icon === 'string' ? manifest.icon : undefined);
  if (iconRel === undefined) return undefined;
  const file = join(dir, iconRel);
  return isFile(file) ? file : undefined;
}

function pluginIcons() {
  if (!isDirectory(pluginsRoot)) return [];
  return readdirSync(pluginsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort()
    .flatMap((slug) => {
      const file = iconFile(join(pluginsRoot, slug));
      return file === undefined ? [] : [{ label: slug, file }];
    });
}

function resolveSource(arg) {
  const asFile = resolve(process.cwd(), arg);
  if (isFile(asFile)) return { label: basename(asFile), file: asFile };
  const dir = join(pluginsRoot, arg);
  if (!isDirectory(dir)) fail(`no such plugin or file: ${arg}`, usage());
  const file = iconFile(dir);
  if (file === undefined) fail(`plugins/${arg} exports no icon to preview`);
  return { label: arg, file };
}

/**
 * Base64 copies of one icon at each display size, rendered at `scale` so the
 * sheet stays sharp when it is written at that multiplier.
 */
function renderArt(file, scale) {
  const extension = extname(file).toLowerCase();
  const svg = extension === '.svg' ? readFileSync(file, 'utf8') : undefined;
  if (svg === undefined && MIME[extension] === undefined) {
    fail(`${file} is not an SVG, PNG, JPEG, or WebP icon`);
  }
  const art = {};
  for (const size of [CARD_ART, ROW_ART, DETAIL_ART]) {
    let mime;
    let bytes;
    if (svg !== undefined) {
      try {
        bytes = new Resvg(svg, {
          fitTo: { mode: 'width', value: Math.max(1, Math.round(size * scale)) },
        })
          .render()
          .asPng();
      } catch (cause) {
        fail(`cannot render ${file}: ${firstLine(cause.message)}`);
      }
      mime = 'image/png';
    } else {
      bytes = readFileSync(file);
      mime = MIME[extension];
    }
    art[size] = { mime, data: bytes.toString('base64') };
  }
  return art;
}

const escapeXml = (text) =>
  String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Clip a row label to the label column, keeping plugin slugs and file names readable. */
function shorten(label) {
  return label.length <= 22 ? label : `${label.slice(0, 21)}...`;
}

function textTag({ x, y, size, fill, anchor, weight }, content) {
  const parts = [`x="${x}"`, `y="${y}"`, `font-family="${FONT}"`, `font-size="${size}"`, `fill="${fill}"`];
  if (anchor !== undefined) parts.push(`text-anchor="${anchor}"`);
  if (weight !== undefined) parts.push(`font-weight="${weight}"`);
  return `<text ${parts.join(' ')}>${escapeXml(content)}</text>`;
}

function tile(x, y, size, radius, theme) {
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${radius}" fill="${theme.tile}" stroke="${theme.border}" stroke-width="0.5"/>`;
}

function artwork(x, y, size, art) {
  return `<image x="${x}" y="${y}" width="${size}" height="${size}" href="data:${art.mime};base64,${art.data}"/>`;
}

function sizeCaption(centerX, baseline, size, theme) {
  return textTag({ x: centerX, y: baseline, size: 9, fill: theme.muted, anchor: 'middle' }, String(size));
}

/** One theme's panel for one icon row: card frame, row frame, then enlargement. */
function themePanel(theme, x, y, row) {
  const parts = [
    `<rect x="${x}" y="${y}" width="${panelWidth}" height="${panelHeight}" rx="${LAYOUT.panelRadius}" fill="${theme.page}" stroke="${theme.panelBorder}" stroke-width="0.5"/>`,
  ];
  const slotY = y + LAYOUT.panelPad;
  const captionY = slotY + DETAIL_ART + 9;
  let cursorX = x + LAYOUT.panelPad;

  const cardY = slotY + (DETAIL_ART - CARD_FRAME) / 2;
  parts.push(tile(cursorX, cardY, CARD_FRAME, LAYOUT.cardRadius, theme));
  parts.push(
    artwork(cursorX + (CARD_FRAME - CARD_ART) / 2, cardY + (CARD_FRAME - CARD_ART) / 2, CARD_ART, row.art[CARD_ART]),
  );
  parts.push(sizeCaption(cursorX + CARD_FRAME / 2, captionY, CARD_ART, theme));
  cursorX += CARD_FRAME + LAYOUT.slotGap;

  const rowY = slotY + (DETAIL_ART - ROW_FRAME) / 2;
  parts.push(tile(cursorX, rowY, ROW_FRAME, LAYOUT.rowRadius, theme));
  parts.push(artwork(cursorX + (ROW_FRAME - ROW_ART) / 2, rowY + (ROW_FRAME - ROW_ART) / 2, ROW_ART, row.art[ROW_ART]));
  parts.push(sizeCaption(cursorX + ROW_FRAME / 2, captionY, ROW_ART, theme));
  cursorX += ROW_FRAME + LAYOUT.slotGap;

  parts.push(artwork(cursorX, slotY, DETAIL_ART, row.art[DETAIL_ART]));
  parts.push(sizeCaption(cursorX + DETAIL_ART / 2, captionY, DETAIL_ART, theme));
  return parts.join('\n');
}

function buildSheet(rows, scale) {
  const width = LAYOUT.pad * 2 + LAYOUT.labelWidth + panelWidth * 2 + LAYOUT.panelGap;
  const height = LAYOUT.headerHeight + rows.length * rowHeight + LAYOUT.pad;
  const parts = [`<rect width="${width}" height="${height}" fill="${CANVAS}"/>`];

  parts.push(
    textTag({ x: LAYOUT.pad, y: 24, size: 14, fill: '#1d1f25', weight: 600 }, 'Plugin icon preview'),
    textTag(
      { x: LAYOUT.pad, y: 42, size: 10, fill: '#5d626c' },
      `Plugin Manager sizes: ${CARD_ART}px card, ${ROW_ART}px row, ${DETAIL_ART}px enlargement, rendered at ${scale}x`,
    ),
  );

  THEMES.forEach((theme, index) => {
    const x = LAYOUT.pad + LAYOUT.labelWidth + index * (panelWidth + LAYOUT.panelGap);
    parts.push(textTag({ x: x + 2, y: 58, size: 11, fill: '#41454e', weight: 600 }, theme.key));
  });

  rows.forEach((row, index) => {
    const rowY = LAYOUT.headerHeight + index * rowHeight;
    parts.push(
      textTag({ x: LAYOUT.pad, y: rowY + panelHeight / 2 + 4, size: 12, fill: '#24262d' }, shorten(row.label)),
    );
    THEMES.forEach((theme, themeIndex) => {
      const x = LAYOUT.pad + LAYOUT.labelWidth + themeIndex * (panelWidth + LAYOUT.panelGap);
      parts.push(themePanel(theme, x, rowY, row));
    });
  });

  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n${parts.join('\n')}\n</svg>`,
    width,
    height,
  };
}

const { help, outDir, scale, sources } = parseArgs(process.argv.slice(2));
if (help) {
  console.log(usage());
  process.exit(0);
}

const icons = sources.length > 0 ? sources.map(resolveSource) : pluginIcons();
if (icons.length === 0) fail('no plugin icons found under plugins/');

const rows = icons.map((icon) => ({ label: icon.label, art: renderArt(icon.file, scale) }));
const { svg, width, height } = buildSheet(rows, scale);
let png;
try {
  png = new Resvg(svg, { fitTo: { mode: 'width', value: Math.round(width * scale) } }).render().asPng();
} catch (cause) {
  fail(`cannot compose the sheet: ${firstLine(cause.message)}`);
}

const file = join(outDir, 'icon-preview.png');
mkdirSync(outDir, { recursive: true });
writeFileSync(file, png);
const shown = relative(root, file);
console.log(
  `icon-preview: wrote ${shown.startsWith('..') ? file : shown} (${rows.length} icon${rows.length === 1 ? '' : 's'})`,
);
