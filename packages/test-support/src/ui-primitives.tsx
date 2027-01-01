/**
 * Test double for the UI primitives that dsh supplies in its module table.
 *
 * Every export takes its type from the installed DSH package, so a prop-contract
 * change fails this package's typecheck until the stand-in is updated. These
 * controls preserve the observable element and callback contract used by the
 * plugins. Component tests otherwise use real React, real plugin components,
 * and jsdom; this is the external runtime boundary they replace.
 */
import { forwardRef, useEffect, useRef, type ComponentProps, type ReactElement } from 'react';
import { createPortal } from 'react-dom';

type DshPrimitives = typeof import('@deepseek-ai/dsh-client-ui-primitives');
type ButtonProps = ComponentProps<DshPrimitives['Button']>;
type IconProps = Parameters<DshPrimitives['IconSearchOutlineMedium']>[0];
type IconComponent = (props: IconProps) => ReactElement;

export const Button: DshPrimitives['Button'] = forwardRef<HTMLButtonElement, Omit<ButtonProps, 'ref'>>(function Button(
  { variant: _variant, size: _size, icon, type = 'button', ...props },
  ref,
) {
  return (
    <button {...props} ref={ref} type={type}>
      {icon}
      {props.children}
    </button>
  );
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
  return (
    <input
      type="checkbox"
      role="switch"
      aria-label={label}
      aria-describedby={describedBy}
      checked={checked}
      disabled={disabled}
      title={title}
      className={className}
      autoFocus={autoFocus}
      onChange={(event) => onChange(event.currentTarget.checked)}
    />
  );
};

type ModalProps = ComponentProps<DshPrimitives['Modal']>;

export const Modal: DshPrimitives['Modal'] = function Modal({ open, onClose, title, children, className }: ModalProps) {
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const opener = useRef<HTMLElement | null>(null);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    const active = document.activeElement;
    opener.current = active instanceof HTMLElement ? active : null;
    const initial = element?.querySelector<HTMLElement>('[data-modal-autofocus]') ?? element;
    initial?.focus();
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      close.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const current = document.activeElement;
      if (opener.current?.isConnected === true && (current === document.body || element?.contains(current) === true)) {
        opener.current.focus();
      }
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div data-test-modal-root="">
      <div
        data-test-modal-mask=""
        aria-hidden={true}
        onClick={() => {
          close.current();
        }}
      />
      <div ref={dialog} className={className} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        {children}
      </div>
    </div>,
    document.body,
  );
};

export const ShortcutKeys: DshPrimitives['ShortcutKeys'] = function ShortcutKeys({ keys, className }) {
  return (
    <span className={className}>
      {keys.map((key, index) => (
        <kbd key={index}>{key}</kbd>
      ))}
    </span>
  );
};

function icon(name: string, defaultSize = 16): IconComponent {
  return function Icon({ size = defaultSize, className }) {
    return <svg data-icon={name} width={size} height={size} className={className} aria-hidden={true} />;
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
  return <svg data-icon={`link-${kind}`} width={size} height={size} className={className} aria-hidden={true} />;
};
