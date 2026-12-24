/**
 * Minimal typings for the module-table entries this plugin requires.
 *
 * `@deepseek-ai/dsh-client-ui-primitives` ships with dsh rather than as a
 * workspace dependency, so TypeScript cannot resolve its declarations here.
 * Keep this surface to the exports the browser half uses.
 */
declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { ComponentType } from 'react';

  export const IconChevronDownOutlineRegular: ComponentType<{ size?: number }>;
  export const IconChevronRightOutlineRegular: ComponentType<{ size?: number }>;
  export const IconFolderCloseRegular: ComponentType<{ size?: number }>;
}
