/**
 * Minimal typings for the module-table entries this plugin requires.
 *
 * `@deepseek-ai/dsh-client-ui-primitives` ships with dsh rather than as a
 * workspace dependency. Keep this surface to the exports the browser half uses.
 */
declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { ComponentType } from 'react';

  export const IconChevronDownOutlineMedium: ComponentType<{ size?: number; className?: string }>;
  export const IconChevronUpOutlineMedium: ComponentType<{ size?: number; className?: string }>;
  export const IconCloseOutlineMedium: ComponentType<{ size?: number; className?: string }>;
  export const IconSearchOutlineMedium: ComponentType<{ size?: number; className?: string }>;
}
