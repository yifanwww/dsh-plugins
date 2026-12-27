import type { ReactNode } from 'react';
import styles from './settings-panel.module.css';

export interface SettingsPanelProps {
  /** The plugin-owned rows, status notes and errors shown in the panel. */
  children: ReactNode;
}

/**
 * The vertical container for a bundle's own settings form on its Plugins page.
 *
 * It owns the shared typography and removes the first and last settings rows'
 * outer padding so the page's section spacing is the only gap around them.
 */
export function SettingsPanel({ children }: SettingsPanelProps): ReactNode {
  return <div className={styles.panel}>{children}</div>;
}
