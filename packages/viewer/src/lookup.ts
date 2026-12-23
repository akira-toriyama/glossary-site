import type { Entry } from "./types";

/**
 * Finds the entry that a wikilink names: by its term, or else by one of its aliases. The builder's
 * findBrokenWikilinks accepts the same names, so a link that passes its check leads somewhere.
 */
export function findEntry(entries: Entry[], name: string): Entry | undefined {
  return entries.find((e) => e.term === name) ?? entries.find((e) => e.aliases.includes(name));
}
