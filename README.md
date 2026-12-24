# Frameport

[![CI](https://github.com/DenysHrytsai/Frameport/actions/workflows/ci.yml/badge.svg)](https://github.com/DenysHrytsai/Frameport/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Figma plugin that turns design frames into a ready-to-run **Nuxt 4 + TypeScript + Tailwind v4** project.

Export → unzip → `npm install && npm run dev` → a working frontend, ready to connect to a backend.

## What it generates

- Pages from top-level frames, with file-based routing
- Responsive pages from mobile, tablet and desktop frames of the same page (tablet from `md`, desktop from `lg`)
- Navigation, overlays, variant switches and scroll links from the prototype
- Layout, sections and reusable components
- Text fields and links to a section from anywhere, from [layer names](docs/notation.md)

It generates what the design and the prototype contain. Data, forms and app state are left to the developer.

See [docs/frames-and-pages.md](docs/frames-and-pages.md) and the pages next to it for how to set up a design so the site comes out like the prototype,
and [docs/notation.md](docs/notation.md) for the two things Figma can't express (text fields, links to a section of another frame).

Work in progress. This is an engineering thesis project at Opole University of Technology.

## Development

Requires Node.js 24+ and the Figma desktop app.

```bash
npm install
npm run build      # plugin into dist/, and the zip the site offers (or: npm run watch)
npm run ui:dev     # plugin UI in the browser, with hot reload
npm run lint       # Biome: lint + formatting check (npm run format to fix)
npm run typecheck
npm test
npm run bench -- <exported-project>   # site vs Figma, page by page (export with "Bench" ticked)
npm run bench -- <exported-project> --site <url|folder> --name anima   # another tool's site vs the same Figma frames
npm run metrics -- <project> [<project>…]   # code quality: arbitrary values, class lists, copy-paste
```

In Figma: **Plugins → Development → Import plugin from manifest…** and pick `manifest.json`.

### Project structure

```
src/
  plugin/    Figma main thread: reads the design (the only code that uses the Figma API)
  core/      platform-free logic: the IR, layer notation and the Nuxt generator
ui/          plugin window (Vue + Tailwind), built into a single dist/ui.html
docs/        documentation (preparing designs, layer notation)
test/        unit tests and the IR fixture the CI builds a sample site from
scripts/     dev tools (generate a site from an IR file, rebuild fixtures)
```

## License

[MIT](LICENSE)
