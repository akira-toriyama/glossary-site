import { describe, expect, it } from "vitest";
import { renderInlineMarkdown, renderMarkdown, sourcePath } from "./markdown.ts";

const SOURCE = "https://github.com/akira-toriyama/wand/blob/main/docs/glossary.md";
const render = (md: string) => renderMarkdown(md, SOURCE);

describe("renderMarkdown", () => {
  it("renders a single paragraph", () => {
    expect(render("hello world")).toBe("<p>hello world</p>\n");
  });

  it("renders bold and code", () => {
    expect(render("a **bold** and `code`")).toBe(
      "<p>a <strong>bold</strong> and <code>code</code></p>\n",
    );
  });

  it("renders unordered list items", () => {
    expect(render("- one\n- two")).toBe("<ul>\n<li>one</li>\n<li>two</li>\n</ul>\n");
  });

  it("keeps the folded line of a list item in the item", () => {
    expect(render("- a\n  b\n- c")).toBe("<ul>\n<li>a\nb</li>\n<li>c</li>\n</ul>\n");
  });

  it("nests an indented list in its parent item", () => {
    expect(render("- a\n  - b")).toBe("<ul>\n<li>a\n<ul>\n<li>b</li>\n</ul>\n</li>\n</ul>\n");
  });

  it("renders ordered lists", () => {
    expect(render("1. one\n2. two")).toBe("<ol>\n<li>one</li>\n<li>two</li>\n</ol>\n");
  });

  it("renders tables in a box that scrolls", () => {
    const out = render("| a | b |\n|---|---|\n| `c` | d |");
    expect(out).toMatch(/^<div class="table-wrap"><table>\n[\s\S]+<\/table><\/div>\n$/);
    expect(out).toContain("<th>a</th>");
    expect(out).toContain("<td><code>c</code></td>");
    expect(out).not.toContain("|");
  });

  it("renders fenced code blocks as they are written", () => {
    expect(render("```toml\n[[bindings]]\n  key = 1 # <x>\n```")).toBe(
      '<pre><code class="language-toml">[[bindings]]\n  key = 1 # &lt;x&gt;\n</code></pre>\n',
    );
  });

  it("separates paragraphs by blank line", () => {
    expect(render("first\n\nsecond")).toBe("<p>first</p>\n<p>second</p>\n");
  });

  it("escapes raw HTML in text content", () => {
    const out = render("dangerous <script>alert(1)</script>\n\n<div>block</div>");
    expect(out).toContain("&lt;script&gt;");
    expect(out).toContain("&lt;div&gt;");
    expect(out).not.toMatch(/<(script|div)/);
  });

  it("does not link a javascript: URL", () => {
    expect(render("[x](javascript:alert(1))")).not.toContain("<a");
  });
});

describe("links and images", () => {
  it("renders external links with target=_blank", () => {
    expect(render("see [docs](https://example.com)")).toContain(
      '<a href="https://example.com" target="_blank" rel="noopener">docs</a>',
    );
  });

  it.each([
    ["architecture.md", "blob/main/docs/architecture.md"],
    ["./architecture.md#layers", "blob/main/docs/architecture.md#layers"],
    ["../README.md", "blob/main/README.md"],
    ["/scripts/lint", "blob/main/scripts/lint"],
  ])("resolves the relative link %s as GitHub does", (url, path) => {
    expect(render(`[x](${url})`)).toContain(
      `href="https://github.com/akira-toriyama/wand/${path}"`,
    );
  });

  it("resolves relative links against the folder of the glossary file", () => {
    const source = "https://github.com/akira-toriyama/wand/blob/main/GLOSSARY.md";
    expect(renderMarkdown("[x](docs/a.md)", source)).toContain(
      'href="https://github.com/akira-toriyama/wand/blob/main/docs/a.md"',
    );
  });

  it("renders images with lazy loading and the raw file as src", () => {
    expect(render("![diagram](images/flow.png)")).toContain(
      '<img src="https://github.com/akira-toriyama/wand/raw/main/docs/images/flow.png" alt="diagram" loading="lazy">',
    );
  });
});

describe("wikilinks", () => {
  it("renders wikilinks with data-term attribute", () => {
    expect(render("see [[Aggregate]]")).toContain(
      '<a href="#aggregate" class="wikilink" data-term="Aggregate">Aggregate</a>',
    );
  });

  it("renders display-text wikilinks but routes by target", () => {
    expect(render("see [[Aggregate|集約]]")).toContain('data-term="Aggregate">集約</a>');
  });

  it("trims whitespace around the `|` separator", () => {
    expect(render("see [[Aggregate | 集約 ]]")).toContain('data-term="Aggregate">集約</a>');
  });

  it("joins a name that is folded over two lines", () => {
    expect(render("- see [[Bounded\n  Context]]")).toContain(
      'data-term="Bounded Context">Bounded Context</a>',
    );
  });

  it("escapes the name once", () => {
    expect(render("[[A & B]]")).toContain('data-term="A &amp; B">A &amp; B</a>');
    expect(render('[[say "x"]]')).toContain('data-term="say &quot;x&quot;"');
  });

  it("keeps a code span inside the name, and the link around it", () => {
    expect(render("[[Service Account (`op-sa`)]]")).toContain(
      '<a href="#service-account-op-sa" class="wikilink" data-term="Service Account (`op-sa`)">Service Account (<code>op-sa</code>)</a>',
    );
    expect(render("[[`modify_` prefix]]")).toContain(
      'data-term="`modify_` prefix"><code>modify_</code> prefix</a>',
    );
  });

  it("does not link `[[…]]` in code", () => {
    expect(render("`[[bindings]]` and ``[[a]] ` b``")).not.toContain("<a");
    expect(render("```\n[[bindings]]\n```")).not.toContain("<a");
  });

  it("renders embed `![[term]]` as highlighted reference", () => {
    const out = render("![[Aggregate|集約]]");
    expect(out).toContain('<aside class="embed">');
    expect(out).toContain('class="wikilink embed-link" data-term="Aggregate">📌 集約</a>');
    expect(out).not.toContain("<img");
  });
});

describe("renderInlineMarkdown", () => {
  it("renders without a paragraph", () => {
    expect(renderInlineMarkdown("`a`, [[B]]", SOURCE)).toBe(
      '<code>a</code>, <a href="#b" class="wikilink" data-term="B">B</a>',
    );
  });
});

describe("sourcePath", () => {
  it("returns the path in the repository", () => {
    expect(sourcePath(SOURCE)).toBe("docs/glossary.md");
    expect(sourcePath("https://github.com/o/r/blob/main/docs/%E7%94%A8%E8%AA%9E%20%231.md")).toBe(
      "docs/用語 #1.md",
    );
  });
});
