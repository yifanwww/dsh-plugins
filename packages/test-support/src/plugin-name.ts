/**
 * Remove the npm scope from a package name for the Host display name.
 */
export function unscopedPackageName(packageName: string): string {
  return packageName.replace(/^@[^/]+\//, '');
}
