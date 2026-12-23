/**
 * Renders the Markdown of entry bodies, section overviews and "Don't call it" lines to HTML.
 *
 * markdown-it's default preset keeps `html: false`: raw HTML in a glossary is shown as text.
 * App sets the result with dangerouslySetInnerHTML, so that option must stay off.
 *
 * On top of the preset:
 * - `[[term]]` / `[[term|display]]` is a wikilink, and `![[term]]` an embed. App handles the click.
 * - Relative links and images resolve against the glossary file on GitHub.
 */
import MarkdownIt, { type RendererRule, type StateInline, type Token } from "markdown-it";

const md = new MarkdownIt();

/** `sourceUrl` is the glossary file on GitHub: `https://github.com/<owner>/<repo>/blob/<branch>/<path>`. */
export function renderMarkdown(src: string, sourceUrl: string): string {
  return md.render(src, { sourceUrl });
}

/** For a single line of text: the result has no `<p>` around it. */
export function renderInlineMarkdown(src: string, sourceUrl: string): string {
  return md.renderInline(src, { sourceUrl });
}

/** Path of the glossary file in its repository, such as `docs/glossary.md`. */
export function sourcePath(sourceUrl: string): string {
  return decodeURIComponent(sourceUrl.slice(repoRoot(sourceUrl).length));
}

// Mirrors builder/src/build.ts#slug — keep the two in sync.
export function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/[^\w぀-ヿ一-鿿 -]/g, "")
    .replace(/\s+/g, "-");
}

/** `https://github.com/<owner>/<repo>/blob/<branch>/` */
function repoRoot(sourceUrl: string): string {
  const branch = sourceUrl.indexOf("/blob/") + "/blob/".length;
  return sourceUrl.slice(0, sourceUrl.indexOf("/", branch) + 1);
}

/** Resolves a link the way GitHub does when it shows the glossary file. */
function resolveUrl(url: string, sourceUrl: string): string {
  if (URL.canParse(url)) return url;
  // GitHub reads a leading slash as the root of the repository, not of the host.
  const resolved = /^\/(?!\/)/.test(url)
    ? URL.parse(url.slice(1), repoRoot(sourceUrl))
    : URL.parse(url, sourceUrl);
  return resolved?.href ?? url;
}

// Runs where the parser meets `[[`, so inside a code span it never runs. A code span inside the
// brackets is part of the name: [[Service Account (`op-sa`)]].
const WIKILINK = /(!?)\[\[([^\]]+)\]\]/y;

function wikilink(state: StateInline, silent: boolean): boolean {
  WIKILINK.lastIndex = state.pos;
  const m = WIKILINK.exec(state.src);
  if (!m) return false;
  const [target, display = target] = m[2].split("|").map((s) => s.trim().replace(/\s+/g, " "));
  if (!target) return false;

  if (!silent) {
    const embed = m[1] === "!";
    if (embed) state.push("embed_open", "aside", 1).attrSet("class", "embed");
    state.push("wikilink_open", "a", 1).attrs = [
      ["href", `#${slug(target)}`],
      ["class", embed ? "wikilink embed-link" : "wikilink"],
      ["data-term", target],
    ];
    if (embed) state.push("text", "", 0).content = "📌 ";
    // Only code spans: a name can hold other Markdown characters, such as `*` or `_`.
    display.split(/`([^`]+)`/).forEach((part, i) => {
      if (!part) return;
      const code = i % 2 === 1;
      state.push(code ? "code_inline" : "text", code ? "code" : "", 0).content = part;
    });
    state.push("wikilink_close", "a", -1);
    if (embed) state.push("embed_close", "aside", -1);
  }
  state.pos += m[0].length;
  return true;
}

md.inline.ruler.before("link", "wikilink", wikilink);

function resolveAttr(token: Token, attr: "href" | "src", sourceUrl: string): void {
  token.attrSet(attr, resolveUrl(String(token.attrGet(attr) ?? ""), sourceUrl));
}

md.renderer.rules["link_open"] = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  resolveAttr(token, "href", String(env?.["sourceUrl"]));
  token.attrSet("target", "_blank");
  token.attrSet("rel", "noopener");
  return self.renderToken(tokens, idx, options);
};

const renderImage = md.renderer.rules["image"] as RendererRule;
md.renderer.rules["image"] = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  // The blob page of an image is HTML; the raw URL is the file.
  resolveAttr(token, "src", String(env?.["sourceUrl"]).replace("/blob/", "/raw/"));
  token.attrSet("loading", "lazy");
  return renderImage(tokens, idx, options, env, self);
};

// A wide table scrolls inside this box instead of widening the preview.
md.renderer.rules["table_open"] = () => '<div class="table-wrap"><table>\n';
md.renderer.rules["table_close"] = () => "</table></div>\n";
