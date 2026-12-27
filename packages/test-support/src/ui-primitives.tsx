/**
 * Test double for the UI primitives that dsh supplies in its module table.
 *
 * Every export takes its type from the installed DSH package, so a prop-contract
 * change fails this package's typecheck until the stand-in is updated. These
 * controls preserve the observable element and callback contract used by the
 * plugins. Component tests otherwise use real React, real plugin components,
 * and jsdom; this is the external runtime boundary they replace.
 */
import { createElement, forwardRef, type ChangeEvent, type ComponentProps, type ReactElement } from 'react';

type DshPrimitives = typeof import('@deepseek-ai/dsh-client-ui-primitives');
type ButtonProps = ComponentProps<DshPrimitives['Button']>;
type IconProps = Parameters<DshPrimitives['IconSearchOutlineMedium']>[0];
type IconComponent = (props: IconProps) => ReactElement;

export const Button: DshPrimitives['Button'] = forwardRef<HTMLButtonElement, Omit<ButtonProps, 'ref'>>(function Button(
  { variant: _variant, size: _size, icon, type = 'button', ...props },
  ref,
) {
  return createElement('button', { ...props, ref, type }, icon, props.children);
});

export const Switch: DshPrimitives['Switch'] = function Switch({
  checked,
  onChange,
  label,
  disabled,
  title,
  className,
  autoFocus,
  describedBy,
}) {
  return createElement('input', {
    type: 'checkbox',
    role: 'switch',
    'aria-label': label,
    'aria-describedby': describedBy,
    checked,
    disabled,
    title,
    className,
    autoFocus,
    onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(event.currentTarget.checked),
  });
};

function icon(name: string, defaultSize = 16): IconComponent {
  return function Icon({ size = defaultSize, className }) {
    return createElement('svg', { 'data-icon': name, width: size, height: size, className, 'aria-hidden': true });
  };
}

export const IconChevronDownOutlineRegular: DshPrimitives['IconChevronDownOutlineRegular'] = icon('chevron-down', 14);
export const IconChevronDownOutlineMedium: DshPrimitives['IconChevronDownOutlineMedium'] = icon('chevron-down', 14);
export const IconChevronRightOutlineRegular: DshPrimitives['IconChevronRightOutlineRegular'] = icon('chevron-right');
export const IconChevronUpOutlineMedium: DshPrimitives['IconChevronUpOutlineMedium'] = icon('chevron-up', 14);
export const IconCheckCircleOutlineMedium: DshPrimitives['IconCheckCircleOutlineMedium'] = icon('check-circle');
export const IconCheckOutlineMedium: DshPrimitives['IconCheckOutlineMedium'] = icon('check');
export const IconCloseOutlineMedium: DshPrimitives['IconCloseOutlineMedium'] = icon('close');
export const IconDownloadOutlineRegular: DshPrimitives['IconDownloadOutlineRegular'] = icon('download');
export const IconEllipsisOutlineRegular: DshPrimitives['IconEllipsisOutlineRegular'] = icon('ellipsis');
export const IconFolderCloseRegular: DshPrimitives['IconFolderCloseRegular'] = icon('folder-close');
export const IconFullscreenOutlineRegular: DshPrimitives['IconFullscreenOutlineRegular'] = icon('fullscreen');
export const IconInspectOutlineRegular: DshPrimitives['IconInspectOutlineRegular'] = icon('inspect', 12);
export const IconLoadingOutlineMedium: DshPrimitives['IconLoadingOutlineMedium'] = icon('loading');
export const IconRefreshOutlineMedium: DshPrimitives['IconRefreshOutlineMedium'] = icon('refresh');
export const IconWarningTriangleOutlineMedium: DshPrimitives['IconWarningTriangleOutlineMedium'] =
  icon('warning-triangle');
export const IconCordisPluginOutlineMedium: DshPrimitives['IconCordisPluginOutlineMedium'] = icon('cordis-plugin');
export const IconSearchOutlineMedium: DshPrimitives['IconSearchOutlineMedium'] = icon('search');
export const IconTrashOutlineMedium: DshPrimitives['IconTrashOutlineMedium'] = icon('trash');

export const LinkIconRegular: DshPrimitives['LinkIconRegular'] = function LinkIconRegular({
  kind,
  size = 14,
  className,
}) {
  return createElement('svg', {
    'data-icon': `link-${kind}`,
    width: size,
    height: size,
    className,
    'aria-hidden': true,
  });
};
