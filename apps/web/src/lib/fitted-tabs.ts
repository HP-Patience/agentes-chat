/**
 * Which tabs stay in a strip that has room for only some of them, in their own order. All of them when they fit;
 * otherwise as many from the start as fit beside `More`, with `selected` kept visible while it can be.
 */
export function fittedTabs<T extends string>(
  tabs: readonly T[],
  widths: readonly number[],
  moreWidth: number,
  gap: number,
  available: number,
  selected?: T,
): T[] {
  const all = tabs.map((_, i) => i);
  const widthOf = (indices: Iterable<number>, withMore: boolean) => {
    let sum = 0;
    let count = 0;
    for (const i of indices) {
      sum += widths[i] ?? 0;
      count++;
    }
    if (!withMore) return sum + gap * Math.max(0, count - 1);
    return sum + moreWidth + gap * count;
  };

  if (widthOf(all, false) <= available + 0.5) return [...tabs];

  const shown = new Set(all);
  const selectedIndex = selected === undefined ? -1 : tabs.indexOf(selected);
  // Drop from the end first: the first tabs are the ones people look for most often.
  for (let i = tabs.length - 1; i >= 0 && widthOf(shown, true) > available + 0.5; i--) {
    if (i !== selectedIndex) shown.delete(i);
  }
  // At the narrowest widths even the selected tab may leave the strip; More still opens it.
  if (widthOf(shown, true) > available + 0.5) shown.delete(selectedIndex);

  return tabs.filter((_, i) => shown.has(i));
}
