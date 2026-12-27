import type { ReactNode } from 'react';
import styles from './settings-row.module.css';

export type SettingsRowFeedbackTone = 'note' | 'error';

export interface SettingsRowProps {
  /** Main text of the row; rendered as a `<label>` when `htmlFor` is set. */
  title?: ReactNode;
  /** Optional description under the title, or the row's only text without one. */
  description?: ReactNode;
  /** Optional feedback under the text, such as a validation error or status note. */
  feedback?: ReactNode;
  /** Colour of the feedback text; defaults to the muted note tone. */
  feedbackTone?: SettingsRowFeedbackTone;
  /** Id of the control the title labels; turns the title into a `<label>`. */
  htmlFor?: string;
  /** Id for the description element, so a control can reference it from `aria-describedby`. */
  descriptionId?: string;
  /** The plugin-owned control shown at the right of the row. */
  children?: ReactNode;
}

/**
 * One row of a settings card: title and description on the left, and the
 * plugin's control on the right.
 *
 * Pass a control's id as `htmlFor` when its title should be a native label.
 * `feedback` renders below the description for validation errors or status notes.
 */
export function SettingsRow({
  title,
  description,
  feedback,
  feedbackTone,
  htmlFor,
  descriptionId,
  children,
}: SettingsRowProps): ReactNode {
  return (
    <div className={styles.row}>
      <div className={styles.rowText}>
        {title == null ? null : htmlFor === undefined ? (
          <span className={styles.rowTitle}>{title}</span>
        ) : (
          <label className={styles.rowTitle} htmlFor={htmlFor}>
            {title}
          </label>
        )}
        {description == null ? null : (
          <span id={descriptionId} className={styles.rowDescription}>
            {description}
          </span>
        )}
        {feedback == null ? null : (
          <div className={styles.rowFeedback} data-tone={feedbackTone ?? 'note'}>
            {feedback}
          </div>
        )}
      </div>
      {children == null ? null : <div className={styles.rowControl}>{children}</div>}
    </div>
  );
}
