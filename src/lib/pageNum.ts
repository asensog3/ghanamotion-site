/** "/page/3/" number; undefined when it isn't a whole number of 2 or more. */
export function pageNum(raw: string | undefined): number | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  const n = Number(raw);
  return n >= 2 ? n : undefined;
}
