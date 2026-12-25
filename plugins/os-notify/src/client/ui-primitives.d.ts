/**
 * Minimal typings for the module-table entries this plugin requires.
 *
 * `@deepseek-ai/dsh-client-ui-primitives` ships with dsh rather than as a
 * workspace dependency. The shared settings UI brings its own declarations;
 * this file adds the switch this plugin imports directly.
 */
declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { ComponentType } from 'react';

  export const Switch: ComponentType<{
    checked: boolean;
    label: string;
    disabled?: boolean;
    onChange?: (value: boolean) => void;
  }>;
}
