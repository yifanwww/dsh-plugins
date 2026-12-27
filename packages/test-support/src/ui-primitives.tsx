/**
 * Test double for the UI primitives that dsh supplies in its module table.
 *
 * These controls preserve the observable element and callback contract used by
 * the plugins. Component tests otherwise use real React, real plugin components,
 * and jsdom; this is the external runtime boundary they replace.
 */
import { createElement, type ComponentType, type ReactNode } from 'react';

export const Button: ComponentType<{
  size?: 'sm' | 'md' | 'lg';
  variant?: 'primary' | 'ghost' | 'outline' | 'toolbar';
  disabled?: boolean;
  onClick?: () => void;
  children?: ReactNode;
}> = function Button({ disabled, onClick, children }) {
  return createElement('button', { type: 'button', disabled, onClick }, children);
};

export const Switch: ComponentType<{
  checked: boolean;
  label: string;
  disabled?: boolean;
  onChange?: (value: boolean) => void;
}> = function Switch({ checked, label, disabled, onChange }) {
  return createElement('input', {
    type: 'checkbox',
    role: 'switch',
    'aria-label': label,
    checked,
    disabled,
    onChange: (event: { currentTarget: { checked: boolean } }) => onChange?.(event.currentTarget.checked),
  });
};

function icon(name: string, defaultSize = 16): ComponentType<{ size?: number; className?: string }> {
  return function Icon({ size = defaultSize, className }) {
    return createElement('svg', { 'data-icon': name, width: size, height: size, className, 'aria-hidden': true });
  };
}

export const IconChevronDownOutlineRegular = icon('chevron-down', 14);
export const IconChevronDownOutlineMedium = icon('chevron-down', 14);
export const IconChevronRightOutlineRegular = icon('chevron-right');
export const IconChevronUpOutlineMedium = icon('chevron-up', 14);
export const IconCheckCircleOutlineMedium = icon('check-circle');
export const IconCloseOutlineMedium = icon('close');
export const IconDownloadOutlineRegular = icon('download');
export const IconEllipsisOutlineRegular = icon('ellipsis');
export const IconFolderCloseRegular = icon('folder-close');
export const IconFullscreenOutlineRegular = icon('fullscreen');
export const IconInspectOutlineRegular = icon('inspect', 12);
export const IconWarningTriangleOutlineMedium = icon('warning-triangle');
export const IconCordisPluginOutlineMedium = icon('cordis-plugin');
export const IconSearchOutlineMedium = icon('search');

export const LinkIconRegular: ComponentType<{
  kind: 'url' | 'folder' | 'code' | 'image' | 'document' | 'other';
  href?: string;
  size?: number;
  className?: string;
}> = function LinkIconRegular({ kind, size = 14, className }) {
  return createElement('svg', {
    'data-icon': `link-${kind}`,
    width: size,
    height: size,
    className,
    'aria-hidden': true,
  });
};
