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
import {
  IconDownloadOutlineRegular,
  IconEllipsisOutlineRegular,
  IconInspectOutlineRegular,
  LinkIconRegular,
} from '@deepseek-ai/dsh-client-ui-primitives';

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
    { id: 'copy-code', label: t('copyCode'), icon: <IconInspectOutlineRegular size={14} /> },
    { id: 'copy-image', label: t('copyImage'), icon: <LinkIconRegular kind="image" size={14} /> },
    { id: 'download-image', label: t('downloadImage'), icon: <IconDownloadOutlineRegular size={14} /> },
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
        <IconEllipsisOutlineRegular />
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
