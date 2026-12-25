import type { ReactNode } from 'react';
import { Button } from '@deepseek-ai/dsh-client-ui-primitives';
import { SettingsRow } from './settings-row.js';

export interface SettingsErrorProps {
  /** Error message, announced as an alert. */
  message: ReactNode;
  /** Optional Retry button shown at the right of the row; the label is localized by the plugin. */
  retry?: { label: string; onClick: () => void };
}

/** One error row in a settings card, with an optional Retry action. */
export function SettingsError(props: SettingsErrorProps) {
  return (
    <SettingsRow feedback={<span role="alert">{props.message}</span>} feedbackTone="error">
      {props.retry === undefined ? null : (
        <Button size="sm" variant="outline" onClick={props.retry.onClick}>
          {props.retry.label}
        </Button>
      )}
    </SettingsRow>
  );
}
