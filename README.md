# glossary-site

Turns a repository's `docs/glossary.md` into a searchable static site on GitHub Pages.

A source repository needs no Node dependencies: a short workflow calls the
[reusable workflow](.github/workflows/deploy.yml) here, which holds the builder and the viewer.
Each site shows the terms of one repository; there is no view across repositories.

These repositories deploy a glossary site:
[canon](https://akira-toriyama.github.io/canon/),
[chord](https://akira-toriyama.github.io/chord/),
[dotfiles](https://akira-toriyama.github.io/dotfiles/),
[facet](https://akira-toriyama.github.io/facet/),
[glance](https://akira-toriyama.github.io/glance/),
[perch](https://akira-toriyama.github.io/perch/),
[swift-toml-edit](https://akira-toriyama.github.io/swift-toml-edit/) and
[wand](https://akira-toriyama.github.io/wand/).

## Add a site to a repository

1. In the repository's Settings → Pages, set Source to **GitHub Actions**.
2. Write `docs/glossary.md` in the format below.
3. Add `.github/workflows/glossary.yml`:

```yaml
name: Deploy glossary site
on:
  push:
    branches: [main]
    paths: [docs/glossary.md, .github/workflows/glossary.yml]
  pull_request:
    paths: [docs/glossary.md, .github/workflows/glossary.yml]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages-${{ github.event.number || github.ref }}
  cancel-in-progress: false
jobs:
  deploy:
    uses: akira-toriyama/glossary-site/.github/workflows/deploy.yml@main
```

A push to `main` that changes the glossary deploys the site to
`https://akira-toriyama.github.io/<repo>/`. A pull request builds the site and does not deploy it.

The reusable workflow takes two optional inputs:

| Input | Default | Meaning |
|---|---|---|
| `glossary-path` | `docs/glossary.md` | Path of the glossary in the calling repository, to build from and to link to as the source |
| `builder-ref` | `main` | Ref of this repository to build with |

## Glossary format

The glossary is Markdown, with optional YAML frontmatter.

| Markdown | On the site |
|---|---|
| `# Title` | Site title |
| `## Section` | Section; the text before its first term becomes the section's overview |
| `### Term` | Entry, up to the next heading of level 1 to 3. An entry above the first `## Section` goes in a section named after the site |
| `**Don't call it:** a, b` | Names to avoid, with the indented lines that continue the item; searching for one finds the entry |
| `> [!dontcall]` callout | The same, with the names in the body of the callout |
| `[[Term]]` | Link to another entry; the build log lists the links that match no entry |
| `#tag` | Tag on the entry; a number such as `#448` is not a tag |
| `since:: 1.2` | Version label |
| `deprecated:: true`, or a reason | Deprecated label |
| `related:: [[A]], [[B]]` | Related entries |
| `mermaid` code block outside an entry | Diagram in the section's overview; a section without overview text does not show it. A diagram that does not render fails the build |

A `---` with a heading of level 1 to 3 after it, or nothing, is a separator that the site does not show. With
other text after it, the `---` and that text belong to the entry or overview above.

The builder reads no syntax in a code block other than `mermaid`, and no `[[Term]]` or `#tag` in a code span.

## How it works

```
docs/glossary.md
  → packages/builder   parses the glossary, renders mermaid to SVG, writes glossary.json
  → packages/viewer    static app that fetches glossary.json from its own folder
  → GitHub Pages
```

- [`packages/builder/`](packages/builder/) is a Node CLI. The shape of `glossary.json` is the type
  `GlossaryJson` in [`types.ts`](packages/builder/src/types.ts).
- [`packages/viewer/`](packages/viewer/) uses Vite, React and
  [cmdk](https://github.com/pacocoursey/cmdk). It has no mermaid runtime, because the diagrams are
  already SVG. Its look is defined in [`DESIGN.md`](packages/viewer/DESIGN.md).

## Development

Requires Node 24 or later and pnpm 10 or later.

```sh
pnpm install

# Build the data for the viewer from a glossary, here from a clone of wand next to this repository
node packages/builder/bin/glossary-build.mjs \
  --input ../wand/docs/glossary.md \
  --output packages/viewer/public/glossary.json \
  --repo wand

pnpm run dev      # viewer on the Vite dev server
pnpm run test     # unit tests
pnpm run lint     # Biome
pnpm run build    # type-check and production build
```

`--source-path` sets the path of the glossary in its repository, for the link to the source. It defaults to
`docs/glossary.md`.

The builder exits 1 and writes no output when a mermaid diagram does not render, and its log names each
diagram that failed. With `--strict`, it exits 3 when a `[[Term]]` link matches no entry.

## License

MIT
