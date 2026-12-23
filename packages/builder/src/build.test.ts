import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  build,
  DiagramRenderError,
  extractTags,
  extractWikilinks,
  findBrokenWikilinks,
  parseGlossary,
  slug,
} from "./build.ts";
import type { GlossaryJson } from "./types.ts";

// Stands in for Chrome: a source that holds "BROKEN" does not render.
vi.mock("@mermaid-js/mermaid-cli", () => ({
  run: async (input: string, output: string) => {
    const source = await fs.readFile(input, "utf8");
    if (source.includes("BROKEN")) throw new Error(`cannot parse ${source}`);
    await fs.writeFile(output, "<svg/>");
  },
}));

function makeGlossary(
  entries: { term: string; aliases?: string[]; wikilinks?: string[]; tags?: string[] }[],
): GlossaryJson {
  return {
    repo: "test",
    title: "test",
    generatedAt: "2026-01-01T00:00:00Z",
    sourceUrl: "",
    frontmatter: {},
    diagrams: [],
    sections: [],
    sectionOverviews: [],
    entries: entries.map((e) => ({
      term: e.term,
      section: "",
      body: "",
      dontcall: "",
      aliases: e.aliases ?? [],
      wikilinks: e.wikilinks ?? [],
      anchor: e.term,
      tags: e.tags ?? [],
    })),
  };
}

describe("slug", () => {
  it("lowercases ASCII", () => {
    expect(slug("Hello World")).toBe("hello-world");
  });

  it("strips backticks", () => {
    expect(slug("`code` term")).toBe("code-term");
  });

  it("keeps Japanese characters", () => {
    expect(slug("ユビキタス言語")).toBe("ユビキタス言語");
  });

  it("collapses whitespace into hyphens", () => {
    expect(slug("  multiple   spaces  ")).toBe("-multiple-spaces-");
  });

  it("drops punctuation outside the allow-list", () => {
    expect(slug("foo, bar! baz.")).toBe("foo-bar-baz");
  });
});

describe("parseGlossary", () => {
  it("captures title from H1", () => {
    const md = "# Project Glossary\n\n## Section\n";
    const out = parseGlossary(md);
    expect(out.title).toBe("Project Glossary");
  });

  it("captures sections from H2", () => {
    const md = "## Domain\n\n## Tech\n";
    const out = parseGlossary(md);
    expect(out.sections).toEqual(["Domain", "Tech"]);
  });

  it("captures entries from H3 with body and anchor", () => {
    const md = [
      "## Domain",
      "",
      "### Aggregate",
      "Cluster of entities.",
      "",
      "### Repository",
      "Persistence boundary.",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries).toHaveLength(2);
    expect(out.entries[0]).toMatchObject({
      term: "Aggregate",
      section: "Domain",
      body: "Cluster of entities.",
      anchor: "aggregate",
      tags: [],
    });
    expect(out.entries[1]?.term).toBe("Repository");
  });

  it("captures hashtags from entry body into entry.tags", () => {
    const md = [
      "## Domain",
      "",
      "### Aggregate",
      "Cluster of entities. #ddd #core",
      "Used everywhere. #ddd",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.tags).toEqual(["ddd", "core"]);
  });

  it("extracts Don't call it line into dontcall + aliases", () => {
    const md = [
      "## Domain",
      "",
      "### Aggregate",
      "Cluster of entities.",
      "**Don't call it:** group, bundle",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.dontcall).toBe("group, bundle");
    expect(out.entries[0]?.aliases).toEqual(["group", "bundle"]);
    expect(out.entries[0]?.body).toBe("Cluster of entities.");
  });

  it("joins comma-terminated continuation lines into dontcall", () => {
    const md = [
      "## Domain",
      "",
      "### Aggregate",
      "Cluster of entities.",
      "- **Don't call it:** focused window, active window, frontmost window,",
      "  target app, フォーカスウィンドウ, アクティブウィンドウ",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.aliases).toEqual([
      "focused window",
      "active window",
      "frontmost window",
      "target app",
      "フォーカスウィンドウ",
      "アクティブウィンドウ",
    ]);
    expect(out.entries[0]?.body).not.toContain("target app");
    expect(out.entries[0]?.body).not.toContain("アクティブウィンドウ");
  });

  it("reads a wrapped Don't call it item up to the next item", () => {
    const md = [
      "## Domain",
      "",
      "### Aggregate",
      "Cluster of entities.",
      "- **Don't call it:** group (the old",
      "  name), bundle",
      "  — retired, cluster",
      "  - 補足: この項目は body 扱い",
      "- Code: `Aggregate`",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.dontcall).toBe("group (the old name), bundle — retired, cluster");
    expect(out.entries[0]?.body).toBe(
      ["Cluster of entities.", "  - 補足: この項目は body 扱い", "- Code: `Aggregate`"].join("\n"),
    );
  });

  it("reads a wrapped Don't call it item up to a blank line", () => {
    const md = [
      "### Aggregate",
      "- **Don't call it:** group (the old",
      "  name)",
      "",
      "  Indented text.",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.dontcall).toBe("group (the old name)");
    expect(out.entries[0]?.body).toBe("Indented text.");
  });

  it("reads Don't call it names that start on the next line", () => {
    const md = ["### Aggregate", "- **Don't call it:**", "  group, bundle"].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.aliases).toEqual(["group", "bundle"]);
    expect(out.entries[0]?.body).toBe("");
  });

  it("extracts dontcall from Obsidian callout [!ban]", () => {
    const md = [
      "## Domain",
      "",
      "### Aggregate",
      "Cluster of entities.",
      "> [!ban] Don't call it",
      "> group, bundle, cluster",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.aliases).toEqual(["group", "bundle", "cluster"]);
    expect(out.entries[0]?.body).not.toContain("[!ban]");
    expect(out.entries[0]?.body).not.toContain("group");
  });

  it("supports multi-line callout body", () => {
    const md = [
      "## Domain",
      "",
      "### Aggregate",
      "> [!ban] Don't call it",
      "> a, b, c,",
      "> d, e",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.aliases).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("recognises [!dontcall] and [!noncall] aliases (case-insensitive)", () => {
    const variants = ["dontcall", "DontCall", "NONCALL"];
    for (const v of variants) {
      const md = ["## D", "", "### T", `> [!${v}]`, "> x, y"].join("\n");
      const out = parseGlossary(md);
      expect(out.entries[0]?.aliases).toEqual(["x", "y"]);
    }
  });

  it("does not treat a new bullet as dontcall continuation", () => {
    const md = [
      "## Domain",
      "",
      "### Aggregate",
      "- **Don't call it:** group,",
      "- 設定: `[domain]`",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.aliases).toEqual(["group"]);
    expect(out.entries[0]?.body).toContain("設定:");
  });

  it("collects wikilinks from entry body", () => {
    const md = [
      "## Domain",
      "",
      "### Aggregate",
      "Composed of [[Entity]] and [[Value Object]].",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.wikilinks).toEqual(["Entity", "Value Object"]);
  });

  it("strips display-text from wikilinks (keeps target only)", () => {
    const md = [
      "## Domain",
      "",
      "### Aggregate",
      "See [[Entity|エンティティ]] and [[Value Object | 値オブジェクト]].",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.wikilinks).toEqual(["Entity", "Value Object"]);
  });

  it("does not collect wikilinks from code", () => {
    const md = [
      "## Domain",
      "",
      "### Aggregate",
      "Set by `[[bindings]]`, see [[Entity]].",
      "",
      "```toml",
      "[[sequence]]",
      "",
      "[[sequence.bindings]]",
      "```",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.wikilinks).toEqual(["Entity"]);
  });

  it("captures section overview between H2 and first H3", () => {
    const md = [
      "## Domain",
      "",
      "Overview text spans multiple lines.",
      "",
      "More overview.",
      "",
      "### Aggregate",
      "body",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.sectionOverviews).toHaveLength(1);
    expect(out.sectionOverviews[0]).toMatchObject({
      name: "Domain",
      anchor: "domain",
    });
    expect(out.sectionOverviews[0]?.body).toContain("Overview text");
    expect(out.sectionOverviews[0]?.body).toContain("More overview");
  });

  it("captures mermaid diagrams with section label", () => {
    const md = ["## Architecture", "", "```mermaid", "graph LR; A-->B", "```", ""].join("\n");
    const out = parseGlossary(md);
    expect(out.diagrams).toHaveLength(1);
    expect(out.diagrams[0]).toMatchObject({
      sectionLabel: "Architecture",
      mermaid: "graph LR; A-->B",
    });
  });

  it("treats --- as section/overview separator", () => {
    const md = ["## A", "", "overview", "", "---", "", "## B"].join("\n");
    const out = parseGlossary(md);
    expect(out.sections).toEqual(["A", "B"]);
    expect(out.sectionOverviews[0]).toMatchObject({ name: "A", body: "overview" });
  });

  it("ends an entry at a --- that a heading or the end follows", () => {
    const md = ["## A", "", "### T", "body", "", "---", "", "## B", "### U", "body", "---"];
    const out = parseGlossary(md.join("\n"));
    expect(out.entries.map((e) => e.body)).toEqual(["body", "body"]);
  });

  it("keeps the text after a --- that no heading follows", () => {
    const text = ["before", "", "---", "", "after"].join("\n");
    const out = parseGlossary(["## A", text, "### T", text, "## B"].join("\n"));
    expect(out.sectionOverviews[0]?.body).toBe(text);
    expect(out.entries[0]?.body).toBe(text);
  });
});

describe("fenced code blocks", () => {
  const code = [
    "# comment",
    "## comment",
    "### NotATerm",
    "---",
    "since:: 1.0",
    "- **Don't call it:** example",
  ];

  it("reads nothing in the code of an entry as structure", () => {
    const body = ["before", "```sh", ...code, "```", "after"].join("\n");
    const out = parseGlossary(["## A", "### T", body, "### U"].join("\n"));
    expect(out.sections).toEqual(["A"]);
    expect(out.entries.map((e) => e.term)).toEqual(["T", "U"]);
    expect(out.entries[0]).toMatchObject({ body, dontcall: "" });
    expect(out.entries[0]).not.toHaveProperty("since");
  });

  it("reads nothing in the code of an overview as structure", () => {
    const body = ["before", "```sh", ...code, "```", "after"].join("\n");
    const out = parseGlossary(["## A", body, "### T"].join("\n"));
    expect(out.title).toBe("");
    expect(out.sections).toEqual(["A"]);
    expect(out.entries.map((e) => e.term)).toEqual(["T"]);
    expect(out.sectionOverviews[0]?.body).toBe(body);
  });

  it("reads a block in a file with CRLF line endings", () => {
    const out = parseGlossary("## A\r\n```mermaid\r\ngraph LR\r\n```\r\n");
    expect(out.diagrams).toEqual([{ sectionLabel: "A", mermaid: "graph LR" }]);
  });

  it("closes a block only at a fence of its own kind and length", () => {
    const body = ["````markdown", "```mermaid", "graph LR", "```", "~~~", "# x", "````"].join("\n");
    const out = parseGlossary(["## A", body, "### T", body].join("\n"));
    expect(out.diagrams).toEqual([]);
    expect(out.sectionOverviews[0]?.body).toBe(body);
    expect(out.entries[0]?.body).toBe(body);
  });

  it("closes a block that opens on the line of a list item", () => {
    const body = ["- ```sh", "  # comment", "  ```"].join("\n");
    const out = parseGlossary(["### T", body, "### U"].join("\n"));
    expect(out.entries.map((e) => e.term)).toEqual(["T", "U"]);
    expect(out.entries[0]?.body).toBe(body);
  });
});

describe("inline metadata (Dataview-style key:: value)", () => {
  it("captures since:: into entry.since", () => {
    const md = ["## D", "", "### Term", "since:: 1.2.0", "Body."].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.since).toBe("1.2.0");
    expect(out.entries[0]?.body).toBe("Body.");
  });

  it("captures deprecated:: true as boolean", () => {
    const md = ["## D", "", "### Term", "deprecated:: true", "Body."].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.deprecated).toBe(true);
  });

  it("captures deprecated:: <reason> as string", () => {
    const md = ["## D", "", "### Term", "deprecated:: use Foo instead", "Body."].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.deprecated).toBe("use Foo instead");
  });

  it("captures related:: [[a]], [[b|表示名]] as wikilink list", () => {
    const md = [
      "## D",
      "",
      "### Term",
      "related:: [[Aggregate]], [[Entity|エンティティ]]",
      "Body.",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.related).toEqual(["Aggregate", "Entity"]);
  });

  it("strips metadata lines from body", () => {
    const md = [
      "## D",
      "",
      "### Term",
      "since:: 1.0",
      "deprecated:: true",
      "related:: [[X]]",
      "",
      "Body.",
    ].join("\n");
    const out = parseGlossary(md);
    expect(out.entries[0]?.body).toBe("Body.");
  });
});

describe("extractTags", () => {
  it("captures single #tag in prose", () => {
    expect(extractTags("これは #perf に関する話")).toEqual(["perf"]);
  });

  it("captures multiple unique tags in source order", () => {
    expect(extractTags("see #perf and #a11y; also #perf again")).toEqual(["perf", "a11y"]);
  });

  it("ignores markdown headers (# space)", () => {
    expect(extractTags("# Title\n## Section")).toEqual([]);
  });

  it("ignores URL fragments", () => {
    expect(extractTags("link: https://ex.com/page#section")).toEqual([]);
  });

  it("ignores hashtags inside inline code", () => {
    expect(extractTags("config: `option #default` and #real")).toEqual(["real"]);
  });

  it("ignores hashtags inside fenced code blocks", () => {
    expect(extractTags("```\n#code\n#in_block\n```\n#outside")).toEqual(["outside"]);
  });

  it("ignores numbers", () => {
    expect(extractTags("fixed in #448, #282/#286 and #30")).toEqual([]);
  });

  it("captures a tag that starts with a digit", () => {
    expect(extractTags("see #3d")).toEqual(["3d"]);
  });

  it("supports nested tag separator `/`", () => {
    expect(extractTags("see #domain/aggregate")).toEqual(["domain/aggregate"]);
  });

  it("supports CJK in tag names", () => {
    expect(extractTags("see #要件")).toEqual(["要件"]);
  });
});

describe("extractWikilinks", () => {
  it("ignores links inside code spans of any length", () => {
    expect(extractWikilinks("`[[a]]` ``[[b]] ` [[c]]`` [[D]]")).toEqual(["D"]);
  });

  it("ignores links inside a code span that wraps", () => {
    expect(extractWikilinks("a `[[x]]\n[[y]]` b [[D]]")).toEqual(["D"]);
  });

  it("keeps a link whose name holds code", () => {
    expect(extractWikilinks("see [[Service Account (`op-sa`)]] and [[`modify_` prefix]]")).toEqual([
      "Service Account (`op-sa`)",
      "`modify_` prefix",
    ]);
  });

  it("does not let an unpaired backtick hide the links of the next block", () => {
    expect(extractWikilinks("- a ` b\n- [[C]] ` d\n\n[[E]] `")).toEqual(["C", "E"]);
  });

  it("does not open a code span at an escaped backtick", () => {
    expect(extractWikilinks("a \\` [[B]] `c`")).toEqual(["B"]);
  });
});

describe("findBrokenWikilinks", () => {
  it("returns empty when all wikilink targets resolve", () => {
    const g = makeGlossary([{ term: "Aggregate", wikilinks: ["Entity"] }, { term: "Entity" }]);
    expect(findBrokenWikilinks(g)).toEqual([]);
  });

  it("flags wikilinks whose target does not exist", () => {
    const g = makeGlossary([
      { term: "Aggregate", wikilinks: ["Entity", "GhostTerm"] },
      { term: "Entity" },
    ]);
    const broken = findBrokenWikilinks(g);
    expect(broken).toEqual([{ fromTerm: "Aggregate", target: "GhostTerm" }]);
  });

  it("resolves through aliases (Don't call it members)", () => {
    const g = makeGlossary([
      { term: "non-activating panel", aliases: ["panel"], wikilinks: [] },
      { term: "Other", wikilinks: ["panel"] },
    ]);
    expect(findBrokenWikilinks(g)).toEqual([]);
  });

  it("strips display text and resolves the target half", () => {
    const g = makeGlossary([
      { term: "Aggregate" },
      { term: "Caller", wikilinks: ["Aggregate|集約"] },
    ]);
    expect(findBrokenWikilinks(g)).toEqual([]);
  });
});

describe("build", () => {
  it("names every diagram that does not render, and writes no output", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "glossary-build-test-"));
    const input = path.join(dir, "glossary.md");
    const output = path.join(dir, "glossary.json");
    const diagram = (source: string) => ["```mermaid", source, "```"];
    await fs.writeFile(
      input,
      [
        "## Flow",
        ...diagram("BROKEN one"),
        "## State",
        ...diagram("fine"),
        "## Sequence",
        ...diagram("BROKEN two"),
      ].join("\n"),
    );

    const error = await build({ input, output, repo: "test", sourcePath: "g.md" }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(DiagramRenderError);
    const { message } = error as DiagramRenderError;
    expect(message).toContain("2 of 3 diagrams");
    expect(message).toContain('diagram 1 (section "Flow"): cannot parse BROKEN one');
    expect(message).toContain('diagram 3 (section "Sequence"): cannot parse BROKEN two');
    await expect(fs.access(output)).rejects.toThrow();
    await fs.rm(dir, { recursive: true });
  });

  async function buildMarkdown(md: string, sourcePath = "docs/glossary.md"): Promise<GlossaryJson> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "glossary-build-test-"));
    try {
      const input = path.join(dir, "glossary.md");
      await fs.writeFile(input, md);
      const output = path.join(dir, "glossary.json");
      return await build({ input, output, repo: "test", sourcePath });
    } finally {
      await fs.rm(dir, { recursive: true });
    }
  }

  it("puts the terms above the first section in a section named after the site", async () => {
    const out = await buildMarkdown("# Site\n\n### Early\n\n## Domain\n\n### Late\n");
    expect(out.sections).toEqual(["Site", "Domain"]);
    expect(out.entries.map((e) => [e.term, e.section])).toEqual([
      ["Early", "Site"],
      ["Late", "Domain"],
    ]);
  });

  it("adds no section when every term has one", async () => {
    const out = await buildMarkdown("# Site\n\n## Domain\n\n### Term\n");
    expect(out.sections).toEqual(["Domain"]);
  });

  it("links to the source at the path it is given", async () => {
    const blob = "https://github.com/akira-toriyama/test/blob/main";
    expect((await buildMarkdown("", "docs/glossary.md")).sourceUrl).toBe(
      `${blob}/docs/glossary.md`,
    );
    expect((await buildMarkdown("", "./a b/#1.md")).sourceUrl).toBe(`${blob}/a%20b/%231.md`);
  });
});
