import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import GithubSlugger from 'github-slugger';
import { marked } from 'marked';
import semver from 'semver';
import config from '../dsh-plugins.config.json' with { type: 'json' };
import manifest from '../package.json' with { type: 'json' };
import { readLifecycle } from './plugin-lifecycle.mjs';

function error(file, message) {
  console.error(`${file}: ${message}`);
  process.exitCode = 1;
}

// Include new work before staging, but exclude ignored builds and deleted files.
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
})
  .split('\0')
  .filter((file) => file && existsSync(file));
const paths = new Set(files);
const docs = new Map();
const plugins = new Set();
const privatePlugins = new Set();

for (const file of files) {
  for (let dir = path.dirname(file); dir !== '.'; dir = path.dirname(dir)) paths.add(dir);
  const plugin = /^plugins\/([^/]+)\/package\.json$/.exec(file);
  if (plugin) {
    plugins.add(plugin[1]);
    if (JSON.parse(readFileSync(file, 'utf8')).private === true) privatePlugins.add(plugin[1]);
  }
  if (!file.endsWith('.md')) continue;

  const headings = new Set();
  const links = [];
  const references = new Set();
  const slugger = new GithubSlugger();
  const tokens = marked.lexer(readFileSync(file, 'utf8'));
  marked.walkTokens(tokens, (token) => {
    if (token.type === 'heading') headings.add(slugger.slug(token.text));
    if (token.type === 'link' || token.type === 'image') links.push(token.href);
    if (token.type === 'link') references.add(path.normalize(token.href));
    if (token.type === 'codespan' || token.type === 'code') {
      for (const [, command] of token.text.matchAll(/^\s*pnpm (?:run )?([\w:-]+)(?=\s|$)/gm)) {
        if (command.startsWith('-') || ['install', 'add', 'exec'].includes(command)) continue;
        if (!Object.hasOwn(manifest.scripts, command)) error(file, `unknown root script "${command}" in pnpm example`);
      }
    }
  });
  docs.set(file, { headings, links, references });
}

for (const [file, { links }] of docs) {
  for (const href of links) {
    if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(href)) continue;
    let target, fragment;
    try {
      const [url, hash] = href.split('#');
      const relative = decodeURIComponent(url.split('?')[0]);
      target = relative ? path.join(path.dirname(file), relative).replace(/\/$/, '') : file;
      fragment = decodeURIComponent(hash ?? '');
    } catch {
      error(file, `invalid URL encoding in ${href}`);
      continue;
    }
    if (!paths.has(target) && target !== '.') error(file, `missing link target ${href}`);
    else if (fragment && docs.has(target) && !docs.get(target).headings.has(fragment)) {
      error(file, `missing heading in ${href}`);
    }
  }
}

const lifecycleFile = 'plugin-lifecycle.json';
try {
  const registry = readLifecycle();
  const missing = new Set(plugins);
  for (const [stage, slugs] of Object.entries(registry)) {
    for (const slug of slugs) {
      const hasPackage = plugins.has(slug);
      if (stage === 'proposal') {
        if (hasPackage) error(lifecycleFile, `"${slug}" has a package and cannot be in "${stage}"`);
      } else if (!hasPackage) {
        error(lifecycleFile, `"${slug}" in "${stage}" needs a package`);
      } else if (privatePlugins.has(slug) !== (stage === 'private-development')) {
        error(lifecycleFile, `"${slug}" in "${stage}" conflicts with private in plugins/${slug}/package.json`);
      }
      missing.delete(slug);
    }
  }
  for (const slug of missing) error(lifecycleFile, `missing lifecycle stage for "${slug}"`);
} catch (cause) {
  error(lifecycleFile, cause.message);
}

const pendingFile = 'pending-releases.json';
if (!existsSync(pendingFile)) {
  error(pendingFile, 'missing pending-release list');
} else {
  let pending;
  try {
    pending = JSON.parse(readFileSync(pendingFile, 'utf8'));
  } catch (cause) {
    error(pendingFile, `invalid JSON: ${cause.message}`);
  }
  if (pending !== undefined) {
    if (!Array.isArray(pending) || pending.some((slug) => typeof slug !== 'string')) {
      error(pendingFile, 'expected a JSON array of plugin slugs');
    } else {
      const seen = new Set();
      for (const slug of pending) {
        if (seen.has(slug)) error(pendingFile, `duplicate plugin slug "${slug}"`);
        else if (!plugins.has(slug)) error(pendingFile, `unknown plugin slug "${slug}"`);
        seen.add(slug);
      }
    }
  }
}

for (const slug of plugins) {
  const readme = `plugins/${slug}/README.md`;
  if (!docs.get('AGENTS.md')?.references.has(readme)) error('AGENTS.md', `add a link to ${readme}`);
  const listed = docs.get('README.md')?.references.has(readme);
  if (privatePlugins.has(slug)) {
    if (listed) {
      error('README.md', `remove ${readme}: the plugin has "private": true and is not ready to publish on npm`);
    }
  } else if (!listed) {
    error('README.md', `add a link to ${readme}`);
  }
}

for (const dir of ['templates/plugin', ...Array.from(plugins, (slug) => `plugins/${slug}`)]) {
  const file = `${dir}/package.json`;
  const range = JSON.parse(readFileSync(file, 'utf8')).engines?.dsh;
  if (!range || !semver.satisfies(config.dshVersion, range, { includePrerelease: true })) {
    error(file, `engines.dsh must include the documented target ${config.dshVersion}`);
  }
}

if (!process.exitCode) console.log(`Checked ${docs.size} Markdown files and ${plugins.size} plugins.`);
