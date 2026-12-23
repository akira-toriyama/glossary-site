---
version: alpha
name: Glossary Viewer — Zinc & Amber
description: >-
  The visual identity of the shared viewer that generates a static site from
  each repository's glossary. A light theme built from zinc (a neutral
  grayscale), an indigo accent and an amber warning color. The values are taken
  from the implementation in packages/viewer/src/styles.css.
colors:
  primary: "#4f46e5"
  primary-bg: "#eef2ff"
  primary-fg: "#ffffff"
  secondary: "#71717a"
  neutral: "#f7f7f5"
  surface: "#ffffff"
  on-surface: "#18181b"
  on-surface-strong: "#0a0a0b"
  line: "#e4e4e7"
  line-strong: "#d4d4d8"
  highlight-bg: "#fef3c7"
  highlight-fg: "#78350f"
  warn-bg: "#fef3c7"
  warn-line: "#f59e0b"
  warn-fg: "#92400e"
  code-bg: "#f1f3f5"
  code-fg: "#1f1f23"
typography:
  headline-entry:
    fontFamily: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  headline-app:
    fontFamily: -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Yu Gothic", sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.55
    letterSpacing: "-0.01em"
  body-md:
    fontFamily: -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Yu Gothic", sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "\"palt\""
  body-sm:
    fontFamily: -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Yu Gothic", sans-serif
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.55
  search-input:
    fontFamily: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.4
  item-term:
    fontFamily: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
  label-caps:
    fontFamily: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.55
    letterSpacing: "0.05em"
  label-chip:
    fontFamily: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1
  label-kbd:
    fontFamily: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace
    fontSize: 10px
    fontWeight: 400
    lineHeight: 1
spacing:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 14px
  xl: 16px
  xxl: 22px
  preview-x: 36px
  preview-y: 28px
  sidebar-width: 380px
  layout-gap: 14px
rounded:
  sm: 6px
  md: 10px
  pill: 999px
components:
  app-header:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-strong}"
    padding: 12px
  sidebar:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
  search-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.search-input}"
  item:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: 8px
  item-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-fg}"
    rounded: "{rounded.sm}"
  search-highlight:
    backgroundColor: "{colors.highlight-bg}"
    textColor: "{colors.highlight-fg}"
  stat-chip:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.secondary}"
    rounded: "{rounded.pill}"
    typography: "{typography.label-chip}"
  tag-chip:
    backgroundColor: "{colors.code-bg}"
    textColor: "{colors.secondary}"
    rounded: "{rounded.pill}"
  since-chip:
    backgroundColor: "{colors.primary-bg}"
    textColor: "{colors.primary}"
    rounded: "{rounded.pill}"
  deprecated-chip:
    backgroundColor: "{colors.warn-bg}"
    textColor: "{colors.warn-fg}"
    rounded: "{rounded.pill}"
  kbd:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.secondary}"
    rounded: "4px"
    typography: "{typography.label-kbd}"
  dontcall-callout:
    backgroundColor: "{colors.warn-bg}"
    textColor: "{colors.warn-fg}"
    rounded: "{rounded.sm}"
    padding: 12px
  code-inline:
    backgroundColor: "{colors.code-bg}"
    textColor: "{colors.code-fg}"
    rounded: "4px"
  code-block:
    backgroundColor: "{colors.code-bg}"
    textColor: "{colors.code-fg}"
    rounded: "{rounded.sm}"
    padding: 8px
  table:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
  table-header:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.on-surface-strong}"
  blockquote:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
---

# DESIGN.md — Glossary Viewer

This is the visual identity of the **shared viewer** that generates a static site from each
repository's glossary. Every glossary site comes from this one viewer, so this file is the single
source for the look of all of them. The [README](../../README.md) lists the sites.

It proposes no new design. It records the look that `packages/viewer/src/styles.css` implements, and
every token value is taken from that file: from the CSS variables in `:root` and from the values in
the selectors.

## Overview

The glossary viewer is a tool for reading. **Legibility and fast search** come before decoration. The
base is a quiet, neutral light theme: a zinc grayscale on an off-white ground. Indigo, the only brand
accent, marks actions, the current position and links, and nothing else. Amber marks warnings,
deprecated terms and highlights, and appears nowhere else.

The character is **engineered / quiet / dense**. Terms, search and labels use a terminal-like
monospace font, which gives the precision of technical documentation. Body text uses the operating
system's sans font, which keeps long text readable. The look is identical for every repository's
glossary, so that the sites read as tools of one family.

The layout has two panes: the search palette (cmdk) on the left and the preview on the right.
Information is dense, but whitespace and card borders separate the areas and keep the page from
feeling cramped.

The implementation also has a dark theme, under `prefers-color-scheme: dark`. The identity is based on
the **light theme**, and the token values here are the light ones. The dark theme is an automatic
inversion in which every color keeps its role.

## Colors

The palette is a high-contrast, neutral zinc scale with a single indigo accent and an amber warning
color.

- **Primary / Indigo (#4f46e5):** the only brand accent. It is used only for actions and the current
  position: links, the selected item, the focus ring and the `since` chip. Text on an indigo fill
  is **Primary FG (#ffffff)**, and pale indigo surfaces are **Primary BG (#eef2ff)**.
- **Secondary / Zinc (#71717a):** subdued text such as metadata, captions, placeholders and inactive
  labels (`--dim`).
- **Neutral (#f7f7f5):** the ground of every page, a slightly warm off-white. Avoiding pure white
  gives it the calm of paper (`--bg`).
- **Surface (#ffffff):** the pure white of cards: header, sidebar and preview (`--card`). The
  difference in lightness from Neutral is what separates the layers.
- **On-surface (#18181b):** standard body text (`--fg`).
- **On-surface Strong (#0a0a0b):** the darkest zinc, for headings and emphasized words
  (`--fg-strong`).
- **Line (#e4e4e7) / Line Strong (#d4d4d8):** card borders, dividers and scrollbars. Lines divide the
  areas, not shadows (`--line` / `--line-strong`).
- **Highlight (#fef3c7 / #78350f):** dark brown text on amber, reserved for text highlights such as
  search hits (`--hl-bg` / `--hl-fg`). No selector uses these two variables.
- **Warn (bg #fef3c7 / line #f59e0b / fg #92400e):** amber reserved for deprecated terms, "Don't call
  it" and warnings. It colors chips, callouts and the strikethrough.
- **Code (bg #f1f3f5 / fg #1f1f23):** ground and text of inline code and code blocks. The ground is
  also that of the tag chip.

The brand colors (indigo and amber) are fixed to the values in the viewer's implementation, and this
file does not change them. The contrast ratios to watch are at the end of
[Do's and Don'ts](#dos-and-donts).

## Typography

Two font families are used, each for its own role.

- **Monospace (`ui-monospace` stack):** every technical or structural element: terms, headings, the
  search input, labels, chips, `kbd` and graph nodes. It falls back through `SFMono-Regular`, Menlo and
  Consolas.
- **System sans (`-apple-system` stack):** body prose. Japanese falls back to Hiragino Sans and Yu
  Gothic, and `font-feature-settings: "palt"` tightens punctuation to make Japanese text easier to
  read.

The levels:

- **Headline (Entry, 28px / 700, monospace):** the term at the top of the preview. `letter-spacing`
  is -0.01em, and `word-break` is set because identifiers can be long.
- **Headline (App, 15px / 600, sans):** the site name in the header.
- **Body (14px / 1.55, sans):** standard body text, with `palt` on.
- **Body Small (13px, sans):** secondary text, related terms, tables and the empty state.
- **Search Input (15px / 1.4, monospace):** the cmdk search box. The caret is indigo.
- **Item Term (13px / 600, monospace):** the term in a search result.
- **Label Caps (11px / 600, monospace, letter-spacing 0.05em, uppercase):** section labels. Uppercase
  with wide spacing reads as a small, mechanical heading. Group headings in the search list have the
  same style at 10px.
- **Label Chip (11px, monospace):** the stat, tag, since and deprecated chips.
- **Label Kbd (10px, monospace):** keyboard shortcuts.

## Layout

The page is three rows, header, main area and footer (`grid-template-rows: auto 1fr auto`, height
`100vh`). The main area is a grid of two columns, a **380px sidebar and the remaining 1fr**, which
hold the search palette and the preview.

Spacing is not a strict arithmetic scale. It uses the values that recur in the implementation:
**4 / 6 / 8 / 14 / 16 / 22px**. Cards are `14px` apart, and the page has `16px` of padding around it.
The preview has wide inner padding, **36px** at the sides and **28px** at the top and bottom, to keep
long text readable. The header and footer have 22px at the sides.

At `max-width: 720px`, the two columns become one, split vertically 45% / 55%. The outer padding
shrinks to 8px, and the help text at the right of the footer is hidden.

## Elevation & Depth

**Borders and differences in surface lightness** show the hierarchy, and the look stays flat. The basic
form is a pure white Surface card on the Neutral ground, with a 1px `--line` border.

There are two subtle shadows:

- **Shadow SM** `0 1px 2px rgba(0,0,0,0.04)`: a very faint contact shadow. No selector uses it.
- **Shadow MD** `0 1px 2px rgba(0,0,0,0.05), 0 4px 12px rgba(0,0,0,0.06)`: a soft lift in two layers,
  for the sidebar and preview cards.

When focus is inside the sidebar, it gains an indigo focus ring (`0 0 0 3px var(--accent-bg)` plus
Shadow MD) that marks what the user is operating. In the dark theme, the shadows keep their roles and
get darker (alpha 0.4 to 0.5).

## Shapes

There are three levels of corner rounding:

- **Rounded SM (6px):** the standard, for small elements other than chips: items, related terms, the
  view toggle, and images, tables and code blocks in the body.
- **Rounded MD (10px):** cards: sidebar, preview and diagrams.
- **Pill (999px):** the fully rounded ends of chips.

A few very small elements, such as `kbd` and inline code, use `4px`. Rounded and sharp corners are not
mixed; every element follows this one set of shapes.

## Components

- **App Header:** Surface ground with a `--line` bottom border. The site name (15px / 600), the
  repository link and the stat chips sit in one row.
- **Sidebar (cmdk palette):** white card (Rounded MD and Shadow MD) with an indigo ring on focus. It
  holds the search input, the group headings and the list of items.
- **Search Input:** transparent and borderless, drawn on the white Surface card, so the token above
  gives Surface as its background. The caret and the selection are indigo.
- **Item:** the term with its aliases below. With `data-selected="true"` it inverts to an indigo fill
  and white text (Item Selected).
- **Chips:** all pills.
  - **Stat chip:** Neutral ground, zinc text, `--line` border.
  - **Tag chip:** Code BG ground, zinc text.
  - **Since chip:** Primary BG ground, indigo text and border. Shows the version that added a term.
  - **Deprecated chip:** Warn BG ground, Warn FG text, Warn Line border.
- **Kbd:** a key cap on a Neutral ground, with a 2px bottom border (`border-bottom-width: 2px`).
- **Don't-call callout:** Warn BG ground with a 3px Warn Line border on the left. Only the right
  corners are rounded (Rounded SM). On every site it lists the names not to use for a term.
- **Inline code:** Code BG and Code FG, `--line` border, 4px corners.
- **Code block:** the colors, border and text size of inline code, on one ground with Rounded SM
  corners. A long line scrolls inside the block.
- **Table:** a `--line` border with Rounded SM corners around the table, and a `--line` between rows.
  The header row has a Neutral ground and On-surface Strong text at weight 600. A table wider than the
  preview scrolls inside its border.
- **List:** bulleted and numbered lists have the same indent and spacing.
- **Blockquote:** Secondary text with a 3px Line Strong border on the left.
- **Wikilink:** dashed indigo underline. On hover, a pale Primary BG appears behind it.
- **Graph:** nodes are Surface rectangles with a Line Strong border, and the active node has an indigo
  fill. Edges are thin Line Strong lines (opacity 0.5), and active edges are solid indigo.

## Do's and Don'ts

- Do: use indigo (Primary) only for actions, the current position and links, and sparingly on one
  screen.
- Do: use amber (Warn and Highlight) only for deprecated terms, warnings and search hits.
- Do: keep the roles of the fonts: monospace for structural elements such as terms, labels and search,
  system sans for body prose.
- Do: show hierarchy with borders and the lightness of surfaces (white Surface on Neutral), not with
  shadows.
- Don't: add an accent color. The brand has three color families: zinc, indigo and amber.
- Don't: mix rounded and sharp corners in one view.
- Don't: use pure white as the page ground. The ground is always Neutral (#f7f7f5), and pure white is
  for cards only.
- Note (WCAG): the zinc text of the tag chip (#71717a) on Code BG (#f1f3f5) has a contrast of 4.34:1,
  just under the 4.5:1 that AA requires. Secondary text on Neutral passes at 4.51:1, with almost no
  margin. Both come from the implementation's own colors, so this file records them and does not
  change the values.
