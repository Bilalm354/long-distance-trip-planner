/** Page address for visitor counts: drops the query and hash, which can hold airports, dates and names. */
export function analyticsUrl(url: string): string {
  return url.split(/[?#]/)[0];
}
