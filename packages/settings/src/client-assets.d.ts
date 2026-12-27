/**
 * Declarations for the stylesheet imports the shared client build inlines.
 *
 * Keep in step with `scripts/build-client.mjs`: `.css` contributes global
 * styles and `.module.css` exports a class map. The `.module.css` declaration
 * must come before `*.css`; TypeScript picks the first matching wildcard.
 */

declare module '*.module.css' {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}

declare module '*.css' {
  export {};
}
