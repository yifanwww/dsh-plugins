# Adding a plugin settings card

[Plugin settings](../README.md) owns the `plugin-settings` section, navigation icon and
`settings.plugins.card` child slot. Each contributor owns its own expandable card, translations,
preferences and save behavior. Keep the feature usable when the page provider is absent.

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
- Order cards with `order`. [OS Notifications](../../os-notify/src/client/index.tsx) uses 10 and
  [Git History](../../git-history/src/client/index.tsx) uses 20. Keep expansion controls, label text
  and error feedback inside the contributing plugin.

## Lifetime and diagnosis

[The provider](../src/client/index.tsx) counts active claims. The first claim registers the section
and declares its root-scoped list slot. Each disposer withdraws its claim once. The last withdrawal
removes the section and its slot. The icon can stay registered while its section is absent.

If the page is missing, inspect the service and claim first. If the page is present but a card
is missing, check the child slot, ID and component. A card with no claim of its own can appear
while another plugin holds the page open, then vanish when that plugin unloads.

See also [provider tests](../src/client/__tests__/client-behavior.test.ts) and the
[contributor tests](../../os-notify/src/client/__tests__/client-behavior.test.ts). In a test profile, check one
contributor alone, both together and withdrawal of the last claim. Confirm that the page
disappears after the last withdrawal and the contributing features work without the provider.
