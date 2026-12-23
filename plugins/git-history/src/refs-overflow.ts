/**
 * Count how many ref chips fit in the commit summary before the overflow
 * indicator. `chipRights` are the chips' right edges relative to the refs
 * container, in display order.
 */
export function visibleRefCount(
  chipRights: readonly number[],
  containerWidth: number,
  gap: number,
  overflowWidth: number,
): number {
  if (chipRights.length === 0) return 0;
  if (chipRights[chipRights.length - 1] <= containerWidth + 0.5) return chipRights.length;

  let visible = 0;
  for (const right of chipRights) {
    if (right + gap + overflowWidth > containerWidth + 0.5) break;
    visible += 1;
  }
  return visible;
}
