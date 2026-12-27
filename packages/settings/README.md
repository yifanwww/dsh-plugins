# Settings

Private, source-only browser helpers shared by DSH plugins for settings UI. The package is
not published: each consuming plugin lists it in `devDependencies` with `workspace:*`, and
[`scripts/build-client.mjs`](../../scripts/build-client.mjs) bundles it into that plugin's
`lib/client.js`.

[`SettingsCard`](src/settings-card.tsx) owns the collapsible shell: the full-width heading button,
the chevron, `aria-expanded`/`aria-controls`, and the hidden body that stays mounted while folded.
It imports its [CSS Module](src/settings-card.module.css) that styles the shell and the title,
and is used by cards on **Settings → Plugins**.

[`SettingsRow`](src/settings-row.tsx) lays out one row: its title and optional description on the
left, the plugin's control on the right, and optional `feedback` (a validation error or
status note) under the text. The title becomes a native `<label>` when given the control's id as
`htmlFor`; `descriptionId` lets a control reference the description from `aria-describedby`.
Feedback uses the muted note tone by default; set `feedbackTone="error"` for validation errors.

[`SettingsError`](src/settings-error.tsx) is the shared error row: it announces its `message` as an
alert and renders an optional Retry button from `retry={{ label, onClick }}` at the right.

```tsx
import { SettingsCard, SettingsRow } from '@dshai/settings';

<SettingsCard title={t('cardTitle')}>
  <SettingsRow title={t('exampleLabel')} description={t('exampleHint')}>
    <Switch label={t('exampleLabel')} checked={enabled} onChange={setEnabled} />
  </SettingsRow>
</SettingsCard>;
```

Each contributing plugin keeps its own registration, controls, translations, error feedback,
settings and save behavior; see
[Adding a plugin settings card](../../plugins/settings-plugins/docs/cards.md). The shell requests
the chevron icons and Retry button from `@deepseek-ai/dsh-client-ui-primitives`, so a consumer
keeps that module in its browser module-table injection and external lists. The package's
`ui-primitives.d.ts` supplies those typings to its consumers, so a plugin declares only the
additional primitives its own source imports. `SettingsRow` and `SettingsError` also work inside
a bundle's own settings form on the Plugins page, as in
[OS Notifications](../../plugins/os-notify/src/client/settings-form.tsx) and
[Git History](../../plugins/git-history/src/client/settings-form.tsx).

Used by [Git History](../../plugins/git-history/src/client/settings-form.tsx) and
[OS Notifications](../../plugins/os-notify/src/client/settings-form.tsx) for the rows and error row
inside their bundle settings forms. `SettingsCard` is the expandable shell for cards contributed
to **Settings → Plugins**.
