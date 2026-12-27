/**
 * Minimal typings for the module-table entries this plugin requires.
 *
 * `@deepseek-ai/dsh-client-ui-primitives` ships with dsh rather than as a
 * workspace dependency. Keep this surface to the exports the browser half uses.
 */
declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { ComponentType } from 'react';

  export const IconCheckCircleOutlineMedium: ComponentType<{ size?: number; className?: string }>;
  export const IconCloseOutlineMedium: ComponentType<{ size?: number; className?: string }>;
  export const IconDownloadOutlineRegular: ComponentType<{ size?: number; className?: string }>;
  export const IconEllipsisOutlineRegular: ComponentType<{ size?: number; className?: string }>;
  export const IconFullscreenOutlineRegular: ComponentType<{ size?: number; className?: string }>;
  export const IconInspectOutlineRegular: ComponentType<{ size?: number; className?: string }>;
  export const IconWarningTriangleOutlineMedium: ComponentType<{ size?: number; className?: string }>;
  export const LinkIconRegular: ComponentType<{
    kind: 'url' | 'folder' | 'code' | 'image' | 'document' | 'other';
    href?: string;
    size?: number;
    className?: string;
  }>;
}
