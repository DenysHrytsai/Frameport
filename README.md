# Frameport

Figma plugin that turns design frames into a ready-to-run **Nuxt 4 + TypeScript + Tailwind v4** project.

Export → unzip → `npm install && npm run dev` → a working frontend, ready to connect to a backend.

## What it generates

- Pages from top-level frames, with file-based routing
- Navigation and overlays from prototype links
- Layout, sections and reusable components
- Forms with validation, built from layer naming conventions
- Service layer with mocks and TypeScript types, ready to swap for real API calls

Work in progress. This is an engineering thesis project at Opole University of Technology.

## Development

Requires Node.js 24+ and the Figma desktop app.

```bash
npm install
npm run build      # or: npm run watch
npm run typecheck
npm test
```

In Figma: **Plugins → Development → Import plugin from manifest…** and pick `manifest.json`.

## License

[MIT](LICENSE)
