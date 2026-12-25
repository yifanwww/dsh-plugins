import child from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import semver from 'semver';

const root = join(import.meta.dirname, '..');

function getNpmTag(prerelease) {
  const type = typeof prerelease?.[0] !== 'string' ? null : prerelease[0];

  switch (type) {
    case null:
      return 'latest';

    case 'alpha':
    case 'beta':
    case 'next':
    case 'rc':
      return type;

    default:
      return 'next';
  }
}

/**
 * Plugin packages are named `@scope/<slug>` and live in `plugins/<slug>`, so the
 * tagged package's manifest can be read directly.
 */
function isPublishable(packageName, version) {
  const slug = packageName.split('/')[1];
  if (!slug) return false;

  const manifestPath = join(root, 'plugins', slug, 'package.json');
  if (!existsSync(manifestPath)) return false;

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (manifest.name !== packageName || manifest.private === true) return false;

  if (version !== manifest.version) {
    throw new Error(
      `Tag version "${version}" does not match ${packageName} package.json version "${String(manifest.version)}"`,
    );
  }
  return true;
}

function release() {
  // This environment variable is injected in Github Actions
  //
  // ```yml
  // - run: node scripts/release.mjs
  //   env:
  //     GITHUB_REF_NAME: ${{ github.ref_name }}
  // ```
  const tag = process.env.GITHUB_REF_NAME;
  if (!tag) return;

  // The tag name format is: `{package_name}_v{version}`
  // for example: @scope/name_v0.0.0, @scope/name_v0.0.0-alpha.1
  const match = /^(@[^/_]+\/[^/_]+)_v(\d[^_]*)$/.exec(tag);
  if (!match || !semver.valid(match[2])) {
    throw new Error(`Invalid release tag "${tag}". Expected @scope/name_v{version}`);
  }
  const [, packageName, version] = match;

  if (!isPublishable(packageName, version)) return;

  const prerelease = semver.prerelease(version);
  const npmTag = getNpmTag(prerelease);

  const cmd = `pnpm publish --filter ${packageName} --tag ${npmTag} --access public --no-git-checks`;
  console.info(cmd);
  child.execSync(cmd, { encoding: 'utf-8', stdio: 'inherit' });
}

release();
