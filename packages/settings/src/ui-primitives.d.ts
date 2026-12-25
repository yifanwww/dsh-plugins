/**
 * Minimal typings for the module-table entries the shared settings UI requires.
 *
 * `@deepseek-ai/dsh-client-ui-primitives` ships with dsh rather than as a
 * workspace dependency. index.ts references this file so the declarations also
 * reach the type-check program of each consuming plugin; a plugin declares
 * only any additional primitives its own browser source imports.
 */
declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { ComponentType, ReactNode } from 'react';

  export const Button: ComponentType<{
    size?: 'sm' | 'md' | 'lg';
    variant?: 'primary' | 'ghost' | 'outline' | 'toolbar';
    disabled?: boolean;
    onClick?: () => void;
    children?: ReactNode;
  }>;

  export const IconChevronDownOutlineRegular: ComponentType<{ size?: number }>;
  export const IconChevronRightOutlineRegular: ComponentType<{ size?: number }>;
}
