/**
 * Minimal typings for the module-table entries this plugin requires.
 *
 * `@deepseek-ai/dsh-client-ui-primitives` ships with dsh rather than as a
 * workspace dependency, so TypeScript cannot resolve its declarations here.
 * Keep this surface to the exports the browser half uses.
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

  export const Switch: ComponentType<{
    checked: boolean;
    label: string;
    disabled?: boolean;
    onChange?: (value: boolean) => void;
  }>;

  export const IconChevronDownOutlineRegular: ComponentType<{ size?: number }>;
  export const IconChevronRightOutlineRegular: ComponentType<{ size?: number }>;
}
