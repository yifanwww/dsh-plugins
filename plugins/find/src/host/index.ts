/**
 * Host half of @dshai/find.
 *
 * The Loader row exists so the enabled bundle contributes its browser module.
 * Find only reads rendered conversation text in the page, so this half keeps
 * no services or storage.
 */
export const name = 'find';

export function apply(): void {}
