export type SearchParams = Record<string, string | string[] | undefined>;

/** Reads one search param as a known option, ignoring anything unexpected. */
export function readOption<T extends string>(
  params: SearchParams,
  name: string,
  options: readonly T[],
): T | undefined {
  return options.find((option) => option === params[name]);
}

/** Builds a link that keeps view state in the URL. Undefined params are left out. */
export function buildHref(path: string, params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  );
  const query = new URLSearchParams(entries).toString();
  return query ? `${path}?${query}` : path;
}
