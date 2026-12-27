/**
 * Actions menu for a rendered Mermaid diagram: an ellipsis trigger beside the
 * expand control with copy-as-code, copy-as-image and download-image items.
 *
 * The popup renders through the host's document portal so the chat scrollport
 * cannot clip it. It aligns its trailing edge with the trigger, flips above
 * when the viewport has no room below, moves focus into the list on open, and
 * returns focus to the trigger on Escape, Tab or selection.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';

import type { DocumentPortal } from './MermaidFence.js';
import type { MessageKey } from './messages.js';
import styles from './DiagramActions.module.css';

/** Props of the diagram actions menu. */
export interface DiagramActionsProps {
  readonly t: (key: MessageKey) => string;
  readonly portal: DocumentPortal;
  readonly triggerClassName: string;
  readonly onCopyCode: () => void;
  readonly onCopyImage: () => void;
  readonly onDownloadImage: () => void;
}

interface MenuPosition {
  readonly top: number;
  readonly right: number;
}

type MenuAction = 'copy-code' | 'copy-image' | 'download-image';

function menuItems(container: HTMLDivElement | null): HTMLButtonElement[] {
  return Array.from(container?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []);
}

function EllipsisIcon(): ReactNode {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
      <circle cx="3.5" cy="8" r="1.25" />
      <circle cx="8" cy="8" r="1.25" />
      <circle cx="12.5" cy="8" r="1.25" />
    </svg>
  );
}

function CodeIcon(): ReactNode {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5M9.2 3.2 6.8 12.8"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ImageIcon(): ReactNode {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <rect x="2" y="3" width="12" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.1" />
      <circle cx="5.5" cy="6.2" r="1" fill="currentColor" />
      <path
        d="M3 11.2 6.3 8.3l2.2 2 1.7-1.4L13 11.3"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DownloadIcon(): ReactNode {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M8 2.5v7.2M5.2 7 8 9.8 10.8 7M2.5 11.5v1.2c0 .44.36.8.8.8h9.4c.44 0 .8-.36.8-.8v-1.2"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Render the diagram actions trigger and, while open, its portaled menu.
 * @param props - localized labels, host portal, trigger styling and copy commands.
 * @returns the ellipsis trigger and its menu when open.
 */
export function DiagramActions({
  t,
  portal: Portal,
  triggerClassName,
  onCopyCode,
  onCopyImage,
  onDownloadImage,
}: DiagramActionsProps): ReactNode {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition>();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const focusOnOpen = useRef<'first' | 'last'>('first');
  const triggerId = useId();
  const menuId = useId();

  const close = useCallback((restoreFocus: boolean): void => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  const openMenu = useCallback((edge: 'first' | 'last'): void => {
    focusOnOpen.current = edge;
    const trigger = triggerRef.current;
    if (trigger !== null) {
      const rect = trigger.getBoundingClientRect();
      setPosition({ top: rect.bottom + 4, right: Math.max(8, window.innerWidth - rect.right) });
    }
    setOpen(true);
  }, []);

  const toggle = (): void => {
    if (open) close(true);
    else openMenu('first');
  };

  useLayoutEffect(() => {
    if (!open) return;
    const update = (): void => {
      const trigger = triggerRef.current;
      if (trigger === null) return;
      const rect = trigger.getBoundingClientRect();
      const menuHeight = menuRef.current?.offsetHeight ?? 0;
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const placeAbove = menuHeight > 0 && menuHeight > below && above > below;
      const top = placeAbove
        ? Math.max(8, rect.top - 4 - menuHeight)
        : Math.min(Math.max(8, rect.bottom + 4), Math.max(8, window.innerHeight - 8 - menuHeight));
      const right = Math.max(8, window.innerWidth - rect.right);
      setPosition((previous) =>
        previous !== undefined && previous.top === top && previous.right === right ? previous : { top, right },
      );
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const items = menuItems(menuRef.current);
    const target = focusOnOpen.current === 'last' ? items[items.length - 1] : items[0];
    target?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target) === true || menuRef.current?.contains(target) === true) return;
      close(false);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) close(true);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, close]);

  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (open) {
      const items = menuItems(menuRef.current);
      const target = event.key === 'ArrowDown' ? items[0] : items[items.length - 1];
      target?.focus({ preventScroll: true });
    } else {
      openMenu(event.key === 'ArrowDown' ? 'first' : 'last');
    }
  };

  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    const items = menuItems(menuRef.current);
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const focusAt = (index: number): void => {
      event.preventDefault();
      const item = items[(index + items.length) % items.length];
      item?.focus({ preventScroll: true });
    };
    switch (event.key) {
      case 'ArrowDown':
        focusAt(current + 1);
        break;
      case 'ArrowUp':
        focusAt(current < 0 ? items.length - 1 : current - 1);
        break;
      case 'Home':
        focusAt(0);
        break;
      case 'End':
        focusAt(items.length - 1);
        break;
      case 'Tab':
        event.preventDefault();
        close(true);
        break;
      default:
        break;
    }
  };

  const select = (action: MenuAction): void => {
    close(true);
    if (action === 'copy-code') onCopyCode();
    else if (action === 'copy-image') onCopyImage();
    else onDownloadImage();
  };

  const entries: ReadonlyArray<{ readonly id: MenuAction; readonly label: string; readonly icon: ReactNode }> = [
    { id: 'copy-code', label: t('copyCode'), icon: <CodeIcon /> },
    { id: 'copy-image', label: t('copyImage'), icon: <ImageIcon /> },
    { id: 'download-image', label: t('downloadImage'), icon: <DownloadIcon /> },
  ];

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        className={triggerClassName}
        aria-label={t('actions')}
        title={t('actions')}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={toggle}
        onKeyDown={onTriggerKeyDown}
      >
        <EllipsisIcon />
      </button>
      {open && position !== undefined && (
        <Portal>
          <div
            ref={menuRef}
            id={menuId}
            className={styles.menu}
            role="menu"
            aria-labelledby={triggerId}
            style={{ top: position.top, right: position.right }}
            onKeyDown={onMenuKeyDown}
          >
            {entries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                role="menuitem"
                className={styles.item}
                onClick={() => select(entry.id)}
              >
                <span className={styles.itemIcon} aria-hidden="true">
                  {entry.icon}
                </span>
                <span className={styles.itemLabel}>{entry.label}</span>
              </button>
            ))}
          </div>
        </Portal>
      )}
    </>
  );
}
