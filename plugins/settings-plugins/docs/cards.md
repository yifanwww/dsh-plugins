# Adding a plugin settings card

[Plugin settings](../README.md) is in [maintenance](../../../docs/lifecycle.md#maintenance).
Work focuses on bug fixes, dependency updates and dsh compatibility for the shared page and
its existing card API.

The plugin owns the `plugin-settings` section, navigation icon and
`settings.plugins.card` child slot. Each contributor owns its card content, translations,
preferences and save behavior; [`@dshai/settings`](../../../packages/settings/README.md)
supplies the expandable shell around it. Keep the feature usable when the page provider is absent.

On dsh 0.4, a bundle can instead register its own settings form through `plugins.bundle.config`
to show it on that plugin's **Settings** tab under **Plugins**, as
[OS Notifications](../../os-notify/src/client/index.tsx) and
[Git History](../../git-history/src/client/index.tsx) do. Use this shared page for cards from
several plugins that appear together in **Settings → Plugins**.

## Claim the page and register the card

In the contributing browser module's `apply`, use optional service injection for the claim and
slot injection for the card. This example assumes the plugin has registered its locale namespace
`NS`, bound its translation function `t` and defined a `Card` component.

```ts
ctx.inject(['pluginSettings'], (scope) => {
  scope.effect(() => scope.pluginSettings.contribute(), 'my-plugin: settings page claim');
});

ctx.slots.inject('settings.plugins.card', () =>
  ctx.slots.register(
    {
      name: 'settings.plugins.card',
      id: 'my-plugin',
      order: 30,
      locale: NS,
      label: () => t('cardTitle'),
    },
    Card,
  ),
);
```

- Keep `pluginSettings` out of the required service list. Put the main feature outside the
  callback so it starts even when the provider is missing.
- Return the claim disposer from the effect and the registration disposer from the slot callback.
  Use a stable, unique ID. Duplicate entries at the same priority can conflict.
- Order cards with `order`.

## Use the shared card and rows

[`@dshai/settings`](../../../packages/settings/README.md) renders the expandable card:
its heading button, chevron, `aria-expanded`/`aria-controls` wiring and hidden body. Add it to the
plugin's `devDependencies` with `workspace:*`, then wrap the plugin's settings rows in it. Each
titled row uses `SettingsRow`: title and description on the left, the control as its children on
the right.

```tsx
import { SettingsCard, SettingsRow } from '@dshai/settings';

<SettingsCard title={t('cardTitle')}>
  <SettingsRow title={t('exampleLabel')} description={t('exampleHint')}>
    <Switch label={t('exampleLabel')} checked={enabled} onChange={setEnabled} />
  </SettingsRow>
</SettingsCard>;
```

Pass a control's id as `htmlFor` when its title should be a native label, `descriptionId` when the
control points `aria-describedby` at the description, and `feedback` for text under the
description such as a validation error or status note. Feedback uses the muted note tone by
default; set `feedbackTone="error"` when the text reports a validation error. Rows supply the
padding and dividers. A card body keeps the rows' outer padding. On a bundle's own Settings tab,
wrap the rows in `SettingsPanel` instead of `SettingsCard` so the Plugins detail page's section
spacing is the only gap above and below them; `SettingsPanel` also owns the shared form typography
and sets `--dsh-settings-row-outer-top` and `--dsh-settings-row-outer-bottom` to `0px`. The card
body stays mounted while folded, keeping state such as a test result. The plugin still owns its
controls, labels, error feedback, preferences and save behavior.
`SettingsPanel`, `SettingsRow` and `SettingsError` work inside a bundle's own settings form on its
Plugins page, as in [OS Notifications](../../os-notify/src/client/settings-form.tsx),
[Mermaid](../../mermaid/src/client/settings-form.tsx), and
[Git History](../../git-history/src/client/settings-form.tsx).

Use `SettingsError` for an error row. It announces `message` as an alert and adds the shared Retry
button at the right when given `retry={{ label, onClick }}`; without `retry` it shows only the
message.

## Lifetime and diagnosis

[The provider](../src/client/index.tsx) counts active claims. The first claim registers the section
and declares its root-scoped list slot. Each disposer withdraws its claim once. The last withdrawal
removes the section and its slot. The icon can stay registered while its section is absent.

A claim tracks the contributor's lifetime, independent of whether its card is visible or
folded. Keeping the claim in the browser module lets a contributor make the page available
before the card can mount. Keep the count in the provider because the
[shared UI package](../../../ARCHITECTURE.md#sharing-a-settings-page) is bundled separately
into each contributor.

If the page is missing, inspect the service and claim first. If the page is present but a card
is missing, check the child slot, ID and component. A card with no claim of its own can appear
while another plugin holds the page open, then vanish when that plugin unloads.

See also [provider tests](../src/client/__tests__/client-behavior.node.test.ts) and
[card shell tests](../../../packages/settings/src/__tests__/settings-card.test.tsx). In a test
profile, check one contributor alone, several together and withdrawal of the last claim. Confirm
that the page disappears after the last withdrawal and the contributing features work without the
provider.
