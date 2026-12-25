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

function icon(name: string): ComponentType<{ size?: number }> {
  return function Icon({ size = 16 }) {
    return createElement('svg', { 'data-icon': name, width: size, height: size, 'aria-hidden': true });
  };
}

export const IconChevronDownOutlineRegular = icon('chevron-down');
export const IconChevronRightOutlineRegular = icon('chevron-right');
export const IconFolderCloseRegular = icon('folder-close');
export const IconCordisPluginOutlineMedium = icon('cordis-plugin');
