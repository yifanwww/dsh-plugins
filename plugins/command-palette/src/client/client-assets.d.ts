/**
 * Declarations for the CSS and asset imports the shared client build handles.
 *
 * Keep in step with `scripts/build-client.mjs`: `.css` contributes global
 * styles, `.module.css` exports a class map, and the listed asset types
 * resolve to data URLs. The `.module.css` declaration must come before
 * `*.css`; TypeScript picks the first matching wildcard.
 */

declare module '*.module.css' {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}

declare module '*.css' {
  export {};
}

declare module '*.avif' {
  const url: string;
  export default url;
}

declare module '*.eot' {
  const url: string;
  export default url;
}

declare module '*.gif' {
  const url: string;
  export default url;
}

declare module '*.ico' {
  const url: string;
  export default url;
}

declare module '*.jpeg' {
  const url: string;
  export default url;
}

declare module '*.jpg' {
  const url: string;
  export default url;
}

declare module '*.otf' {
  const url: string;
  export default url;
}

declare module '*.png' {
  const url: string;
  export default url;
}

declare module '*.svg' {
  const url: string;
  export default url;
}

declare module '*.ttf' {
  const url: string;
  export default url;
}

declare module '*.webp' {
  const url: string;
  export default url;
}

declare module '*.woff' {
  const url: string;
  export default url;
}

declare module '*.woff2' {
  const url: string;
  export default url;
}
