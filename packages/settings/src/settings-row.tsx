import type { ReactNode } from 'react';
import './settings-row.css';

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
export function SettingsRow(props: SettingsRowProps) {
  return (
    <div className="dsh-plugin-settings-row">
      <div className="dsh-plugin-settings-row-text">
        {props.title == null ? null : props.htmlFor === undefined ? (
          <span className="dsh-plugin-settings-row-title">{props.title}</span>
        ) : (
          <label className="dsh-plugin-settings-row-title" htmlFor={props.htmlFor}>
            {props.title}
          </label>
        )}
        {props.description == null ? null : (
          <span id={props.descriptionId} className="dsh-plugin-settings-row-description">
            {props.description}
          </span>
        )}
        {props.feedback == null ? null : (
          <div className="dsh-plugin-settings-row-feedback" data-tone={props.feedbackTone ?? 'note'}>
            {props.feedback}
          </div>
        )}
      </div>
      {props.children == null ? null : <div className="dsh-plugin-settings-row-control">{props.children}</div>}
    </div>
  );
}
