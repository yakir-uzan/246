/** Which days may be shown: from the opening day (0) outwards, up to the first one that is not loaded yet. No holes. */
export function reach(span: { back: number; on: number }, ready: (n: number) => boolean): { from: number; to: number } {
  let from = 0, to = 0;
  if (ready(0)) { while (from > -span.back && ready(from - 1)) from--; while (to < span.on && ready(to + 1)) to++; }
  return { from, to };
}
