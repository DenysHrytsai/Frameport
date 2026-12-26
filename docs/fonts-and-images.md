# Fonts and images

## Colors and text styles

Colors from **color variables** or **color styles** and texts with a **text style** keep their
names in the code: `Colors/Primary` → `bg-primary`, `Heading/H2` → `text-heading-h2`, defined
once in `@theme`; a group every style sits in (`Brand/H1`, `Brand/Label`) is left out: `text-h1`.
Values stay exactly as designed.

Without a variable or style, a color used three times or more is named for what it mostly
colors: `text-ink` (text), `bg-surface` (backgrounds), `border-line` (borders), numbered by use
(`ink-2`…); white and black are Tailwind's own `white` and `black`. Rarer colors are written as
values (`bg-[#7d5ba6]`). Text sizes used often without a text style get names too: `text-h1`,
`text-h2`… for the large ones, `text-body`, `text-small`, `text-caption`. The font most of the text
uses is the page font (`--font-sans`), so texts set in it need no `font-*` class.

## Fonts and images

- **Google Fonts** are downloaded when the project is built and served with your site. Only symbols
  their subsets leave out (`→`, `←`) are loaded from Google.
  Other fonts get `@font-face` rules and a list of the files to put
  into `public/fonts/`; the panel warns about them.
- **Images** keep their fill mode and *Crop*. Vector layers become SVG files; what lies outside
  the page frame is cut off, as in Figma.

## Video

A video fill becomes a muted looping `<video>`; plugins can't export the file, so put
it where the panel says (`public/videos/<layer>.mp4`).

