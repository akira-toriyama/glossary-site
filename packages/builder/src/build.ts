/**
 * glossary builder (library)
 *   parse:  docs/glossary.md (Obsidian-friendly markdown)
 *   render: ```mermaid blocks → SVG (pre-rendered via @mermaid-js/mermaid-cli)
 *   emit:   glossary.json consumed by packages/viewer
 *
 * CLI entry is src/cli.ts (boots via bin/glossary-build.mjs).
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { run as mmdcRun } from "@mermaid-js/mermaid-cli";
import matter from "gray-matter";
import type {
  DiagramInput,
  DiagramOutput,
  Entry,
  GlossaryJson,
  ParsedGlossary,
  SectionOverview,
} from "./types.ts";

export type BuildOptions = {
  input: string;
  output: string;
  repo: string;
  /** Path of the glossary in its own repository, for the link to the source. */
  sourcePath: string;
};

export type WikilinkIssue = {
  fromTerm: string;
  target: string;
};

/**
 * Returns the list of wikilinks whose target term cannot be resolved among
 * known entry terms / aliases. Used by the CLI to warn (or fail in strict
 * mode) on dangling `[[refs]]`.
 */
export function findBrokenWikilinks(result: GlossaryJson): WikilinkIssue[] {
  const known = new Set<string>();
  for (const e of result.entries) {
    known.add(e.term);
    for (const a of e.aliases) known.add(a);
  }
  const broken: WikilinkIssue[] = [];
  for (const e of result.entries) {
    for (const link of e.wikilinks) {
      const target = link.split("|", 1)[0]?.trim() ?? link;
      if (!known.has(target)) {
        broken.push({ fromTerm: e.term, target });
      }
    }
  }
  return broken;
}

/** One or more mermaid diagrams did not render. The message names each of them. */
export class DiagramRenderError extends Error {}

export async function build({
  input,
  output,
  repo,
  sourcePath,
}: BuildOptions): Promise<GlossaryJson> {
  const raw = await fs.readFile(input, "utf8");
  const { content, data: frontmatter } = matter(raw);

  const parsed = parseGlossary(content);

  const diagrams: DiagramOutput[] = [];
  const failures: string[] = [];
  for (const [idx, d] of parsed.diagrams.entries()) {
    try {
      const svg = await renderMermaid(d.mermaid, idx);
      diagrams.push({
        id: `diagram-${idx + 1}`,
        sectionLabel: d.sectionLabel,
        svg,
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      failures.push(`diagram ${idx + 1} (section "${d.sectionLabel}"): ${message}`);
    }
  }
  if (failures.length > 0) {
    throw new DiagramRenderError(
      `mermaid render failed for ${failures.length} of ${parsed.diagrams.length} diagrams\n\n${failures.join("\n\n")}`,
    );
  }

  const title = parsed.title || `${repo} のユビキタス言語`;
  // The viewer lists entries by section, so the terms above the first `##` need a section too.
  const sections = [...parsed.sections];
  if (parsed.entries.some((e) => !e.section) && !sections.includes(title)) sections.unshift(title);
  const entries = parsed.entries.map((e) => (e.section ? e : { ...e, section: title }));

  const result: GlossaryJson = {
    repo,
    title,
    generatedAt: new Date().toISOString(),
    sourceUrl: sourceUrl(repo, sourcePath),
    frontmatter: frontmatter as Record<string, unknown>,
    diagrams,
    sections,
    sectionOverviews: parsed.sectionOverviews,
    entries,
  };

  await fs.mkdir(path.dirname(output), { recursive: true });
  await fs.writeFile(output, JSON.stringify(result, null, 2));
  return result;
}

function sourceUrl(repo: string, sourcePath: string): string {
  const segments = path.posix.join("/", sourcePath).split("/").map(encodeURIComponent);
  return `https://github.com/akira-toriyama/${repo}/blob/main${segments.join("/")}`;
}

type Fence = { info: string; code: string[]; end: number };

/**
 * Reads the fenced code block that opens at `lines[i]`, if one does; `end` is the index after it.
 * As in CommonMark, a block that nothing closes runs to the last line.
 */
function readFence(lines: string[], i: number): Fence | undefined {
  const open = lines[i]?.match(/^\s*(?:(?:[-*+]|\d+[.)])\s+)*(`{3,}(?!.*`)|~{3,})(.*)$/);
  if (!open?.[1]) return undefined;
  const close = new RegExp(`^\\s*${open[1][0]}{${open[1].length},}\\s*$`);
  const codeLines = lines.slice(i + 1).findIndex((l) => close.test(l));
  const codeEnd = codeLines === -1 ? lines.length : i + 1 + codeLines;
  return {
    info: open[2]?.trim() ?? "",
    code: lines.slice(i + 1, codeEnd),
    end: Math.min(codeEnd + 1, lines.length),
  };
}

/** A `---` separates sections when a heading or the end follows it. Before other text it is content. */
function isSeparator(lines: string[], i: number): boolean {
  const isRule = (l: string) => l.trim() === "---";
  if (!isRule(lines[i] ?? "")) return false;
  const next = lines.slice(i + 1).find((l) => l.trim() !== "" && !isRule(l));
  return next === undefined || /^#{1,3} /.test(next);
}

/** An indented line that continues a list item: not a nested item, and not a fence. */
const ITEM_CONTINUATION = /^\s+(?!(?:[-*+]|\d+[.)])\s|`{3}|~{3})\S/;

export function parseGlossary(content: string): ParsedGlossary {
  const lines = content.split(/\r?\n/);
  const out: ParsedGlossary = {
    title: "",
    sections: [],
    entries: [],
    diagrams: [],
    sectionOverviews: [],
  };
  let section = "";
  let i = 0;
  let collectingOverview = false;
  let overviewLines: string[] = [];

  const flushOverview = (): void => {
    if (section && overviewLines.length > 0) {
      const body = overviewLines.join("\n").trim();
      if (body) {
        const existing = out.sectionOverviews.find((s) => s.name === section);
        if (existing) {
          existing.body = body;
        } else {
          const overview: SectionOverview = { name: section, body, anchor: slug(section) };
          out.sectionOverviews.push(overview);
        }
      }
    }
    overviewLines = [];
    collectingOverview = false;
  };

  while (i < lines.length) {
    const line = lines[i] ?? "";

    const fence = readFence(lines, i);
    if (fence) {
      if (/^mermaid\b/.test(fence.info)) {
        const diagram: DiagramInput = {
          sectionLabel: section || "overview",
          mermaid: fence.code.join("\n"),
        };
        out.diagrams.push(diagram);
      } else if (collectingOverview) {
        overviewLines.push(...lines.slice(i, fence.end));
      }
      i = fence.end;
      continue;
    }

    if (/^# [^#]/.test(line)) {
      flushOverview();
      if (!out.title) {
        out.title = line.slice(2).trim();
      }
      i++;
      continue;
    }

    if (/^## [^#]/.test(line)) {
      flushOverview();
      section = line.slice(3).trim();
      if (!out.sections.includes(section)) {
        out.sections.push(section);
      }
      collectingOverview = true;
      i++;
      continue;
    }

    if (/^### /.test(line)) {
      flushOverview();
      const term = line.slice(4).trim();
      const bodyLines: string[] = [];
      i++;
      while (i < lines.length) {
        if (/^#{1,3} /.test(lines[i] ?? "") || isSeparator(lines, i)) break;
        const end = readFence(lines, i)?.end ?? i + 1;
        bodyLines.push(...lines.slice(i, end));
        i = end;
      }
      let dontcall = "";
      const bodyNoDc: string[] = [];
      let since: string | undefined;
      let deprecated: string | boolean | undefined;
      let related: string[] | undefined;
      for (let bi = 0; bi < bodyLines.length; bi++) {
        const bl = bodyLines[bi] ?? "";

        const code = readFence(bodyLines, bi);
        if (code) {
          bodyNoDc.push(...bodyLines.slice(bi, code.end));
          bi = code.end - 1;
          continue;
        }

        // Dataview-style inline metadata at line start: `key:: value`
        const meta = bl.match(/^\s*([a-zA-Z][\w-]*)::\s*(.+)$/);
        if (meta?.[1] && meta?.[2]) {
          const key = meta[1].toLowerCase();
          const value = meta[2].trim();
          if (key === "since") {
            since = value;
            continue;
          }
          if (key === "deprecated") {
            deprecated = /^(true|yes)$/i.test(value) ? true : value;
            continue;
          }
          if (key === "related") {
            related = extractWikilinks(value);
            continue;
          }
        }

        // Obsidian callout: > [!ban] / > [!dontcall] / > [!noncall] (with optional title)
        // Body lines (`> …`) are gathered as comma-separated alias source.
        const callout = bl.match(/^\s*>\s*\[!(ban|dontcall|noncall)\][^\n]*$/i);
        if (callout) {
          const aliasLines: string[] = [];
          let bj = bi + 1;
          while (bj < bodyLines.length) {
            const next = bodyLines[bj] ?? "";
            const cont = next.match(/^\s*>\s?(.*)$/);
            if (!cont) break;
            const piece = (cont[1] ?? "").trim();
            if (piece) aliasLines.push(piece);
            bj++;
          }
          dontcall = aliasLines.join(", ");
          bi = bj - 1;
          continue;
        }

        const names = bl.match(/\*\*Don'?t call it:\*\*\s*(.*)$/);
        if (names) {
          let bj = bi + 1;
          while (ITEM_CONTINUATION.test(bodyLines[bj] ?? "")) bj++;
          const joined = [names[1] ?? "", ...bodyLines.slice(bi + 1, bj)]
            .map((l) => l.trim())
            .join(" ")
            .trim();
          if (joined) {
            dontcall = joined;
            bi = bj - 1;
            continue;
          }
        }
        bodyNoDc.push(bl);
      }
      const aliases = dontcall
        .split(/[,、]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const fullBody = bodyLines.join("\n");
      const wikilinks = extractWikilinks(fullBody);
      const tags = extractTags(fullBody);
      const entry: Entry = {
        term,
        section,
        body: bodyNoDc.join("\n").trim(),
        dontcall,
        aliases,
        wikilinks,
        anchor: slug(term),
        tags,
        ...(since !== undefined && { since }),
        ...(deprecated !== undefined && { deprecated }),
        ...(related !== undefined && { related }),
      };
      out.entries.push(entry);
      continue;
    }

    if (isSeparator(lines, i)) {
      flushOverview();
      i++;
      continue;
    }

    if (collectingOverview && section) {
      overviewLines.push(line);
    }
    i++;
  }
  flushOverview();
  return out;
}

/** A line that starts a block of its own: a list item, a heading, a table row or a blank line. */
const BLOCK_START = /^\s*(?:(?:[-*+]|\d+[.)]|#{1,6})\s|\||$)/;

/**
 * An escaped character, a code span, a `[[link]]` or a `#tag`. A scan from the left takes the one that
 * starts first, so code hides the links and tags in it, and a link may hold code: [[Account (`op`)]].
 */
const INLINE =
  /\\[\p{P}\p{S}]|(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)|\[\[(?<link>[^\]]+)\]\]|(?<=^|\s)#(?<tag>[\p{L}\p{N}][\p{L}\p{N}\-_/]*)/gu;

/**
 * Finds the inline syntax outside the fenced code blocks. It reads one block at a time, so that an
 * unpaired backtick cannot hide the links of the next paragraph or item.
 */
function scanInline(text: string): RegExpExecArray[] {
  const lines = text.split("\n");
  const blocks = [""];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    const fence = readFence(lines, i);
    if (fence) blocks.push("");
    else if (BLOCK_START.test(line)) blocks.push(line);
    else blocks.push(`${blocks.pop()}\n${line}`);
    i = fence?.end ?? i + 1;
  }
  return blocks.flatMap((block) => [...block.matchAll(INLINE)]);
}

/** Returns the target of every `[[target]]` and `[[target|display]]` outside code, in source order. */
export function extractWikilinks(text: string): string[] {
  return scanInline(text)
    .map((m) => m.groups?.["link"]?.split("|", 1)[0]?.trim())
    .filter((s): s is string => Boolean(s));
}

/**
 * Returns the unique Obsidian-style `#tag` tokens outside code, in source order.
 * - A tag follows the start of a line or whitespace, so a URL fragment is not one.
 * - A tag starts with a letter (incl. CJK) or digit, and `/` nests tags.
 * - A tag holds a letter, so a pull request number such as `#448` is not one.
 */
export function extractTags(text: string): string[] {
  const tags = scanInline(text)
    .map((m) => m.groups?.["tag"])
    .filter((t): t is string => t !== undefined && /\p{L}/u.test(t));
  return [...new Set(tags)];
}

export function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/[^\w぀-ヿ一-鿿 -]/g, "")
    .replace(/\s+/g, "-");
}

async function renderMermaid(source: string, idx: number): Promise<string> {
  const tmpDir = path.join(os.tmpdir(), `glossary-mermaid-${process.pid}`);
  await fs.mkdir(tmpDir, { recursive: true });
  const inFile = path.join(tmpDir, `in-${idx}.mmd`);
  const outFile = path.join(tmpDir, `out-${idx}.svg`);
  await fs.writeFile(inFile, source);
  await mmdcRun(inFile as `${string}.mmd`, outFile as `${string}.svg`, {
    puppeteerConfig: { args: ["--no-sandbox", "--disable-setuid-sandbox"] },
    parseMMDOptions: {
      mermaidConfig: { theme: "default", flowchart: { useMaxWidth: true } },
    },
  });
  return await fs.readFile(outFile, "utf8");
}
