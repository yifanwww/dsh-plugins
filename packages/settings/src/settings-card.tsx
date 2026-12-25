import { useId, useState, type ReactNode } from 'react';
import { IconChevronDownOutlineRegular, IconChevronRightOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import './settings-card.css';

export interface SettingsCardProps {
  /** Heading shown in the fold control and used as the section's accessible name. */
  title: string;
  /** The plugin-owned settings rows shown while the card is open. */
  children: ReactNode;
}

/**
 * One expandable settings card for the Settings → Plugins page.
 *
 * The body stays mounted while folded, so a status message or test result
 * inside it survives folding. The card owns only the folding shell and its
 * styling; each plugin supplies its own rows, controls and saving behavior.
 */
export function SettingsCard(props: SettingsCardProps) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <section className="dsh-plugin-settings-card" aria-label={props.title}>
      <button
        type="button"
        className="dsh-plugin-settings-card-head"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="dsh-plugin-settings-card-title">{props.title}</span>
        <span className="dsh-plugin-settings-card-chevron" aria-hidden="true">
          {open ? <IconChevronDownOutlineRegular size={16} /> : <IconChevronRightOutlineRegular size={16} />}
        </span>
      </button>
      <div id={bodyId} className="dsh-plugin-settings-card-body" hidden={!open}>
        {props.children}
      </div>
    </section>
  );
}
