/**
 * Browser half of @dshai/command-palette.
 *
 * This source compiles to `lib/client.js`, which the Web/Desktop page loads as
 * a classic script. The palette is not implemented yet, so this module needs
 * no Client services and registers no slot. Keep module-level code free of
 * side effects: future palette setup belongs in `apply`.
 */
export const inject: string[] = [];

export function apply(): void {}
