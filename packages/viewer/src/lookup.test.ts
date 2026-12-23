import { describe, expect, it } from "vitest";
import { findEntry } from "./lookup.ts";
import { renderMarkdown } from "./markdown.ts";
import type { Entry } from "./types.ts";

const entry = (term: string, aliases: string[] = []): Entry => ({
  term,
  aliases,
  section: "",
  body: "",
  dontcall: "",
  wikilinks: [],
  anchor: "",
});
const entries = [
  entry("rule", ["exclude", "filter"]),
  entry("filter"),
  entry("A & B"),
  entry("Service Account (`op-sa`)"),
];

describe("findEntry", () => {
  it("finds an entry by an alias", () => {
    expect(findEntry(entries, "exclude")?.term).toBe("rule");
  });

  it("prefers the entry with that term to one with that alias", () => {
    expect(findEntry(entries, "filter")?.term).toBe("filter");
  });

  it("finds nothing for an unknown or empty name", () => {
    expect(findEntry(entries, "nope")).toBeUndefined();
    expect(findEntry(entries, "")).toBeUndefined();
  });

  it.each(["A & B", "Service Account (`op-sa`)"])("finds %s from its rendered link", (term) => {
    const html = renderMarkdown(`[[${term}]]`, "https://github.com/o/r/blob/main/docs/glossary.md");
    const name = html.match(/data-term="([^"]*)"/)?.[1].replaceAll("&amp;", "&") ?? "";
    expect(findEntry(entries, name)?.term).toBe(term);
  });
});
