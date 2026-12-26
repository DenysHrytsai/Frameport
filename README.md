# Frameport

A Figma plugin that turns a design and its prototype into a Nuxt 4 project with TypeScript and Tailwind CSS 4.

Run it on a Figma page, export a zip, then `npm install` and `npm run dev`, and the site is running on your computer. The code is meant to be worked on afterwards, so it is split into pages, layouts and components with readable names.

This is my engineering thesis project at Opole University of Technology.

## Features

- Pages with their own routes, made from top-level frames
- One responsive page from the phone, tablet and desktop frames of the same page
- Auto Layout as flexbox and grid
- Links, overlays, hover states, variant switches and animations from the Figma prototype
- A shared layout for the header and footer, sections, and components for repeated blocks
- Colors and text styles as named values in the Tailwind theme
- A preview of the site and a list of problems in the plugin, before you export
- Text fields and links to a section in another frame, set with [layer names](docs/notation.md)

Frameport generates what is in the design. Form validation, data and API calls are left to the developer. What can't be carried over is listed in the plugin and in `FRAMEPORT_WARNINGS.md` inside the zip. See also [what is not supported](docs/not-supported.md).

## Installation

You need the Figma desktop app, and Node.js 24 or newer to run the exported project.

1. [Download the plugin](https://frameport.belgiumcentral.cloudapp.azure.com/frameport.zip) and unzip it. Keep the folder, because Figma runs the plugin from it.
2. Open any design file in the Figma desktop app.
3. Choose Plugins → Development → Import plugin from manifest and pick `manifest.json` from that folder.
4. Run Plugins → Development → Frameport and press Sign in. The [Frameport site](https://frameport.belgiumcentral.cloudapp.azure.com) opens in your browser, where you sign in with GitHub, Google or Figma.

The next steps are in the [documentation](https://frameport.belgiumcentral.cloudapp.azure.com/docs).

## Development

To work on the code you run the site on your computer too. For its database you need Docker.

### 1. Get the code

```bash
git clone https://github.com/DenysHrytsai/Frameport.git
cd Frameport
npm install
```

### 2. Set up sign-in

```bash
cd site
npm install
cp .env.example .env
```

The site signs people in with Figma, GitHub or Google. One of them is enough. Register an OAuth app with the one you choose, then put its client ID and secret in `site/.env`. The links to the right pages are in that file.

| Provider | Callback URL |
|---|---|
| Figma | `http://localhost:3000/auth/figma` |
| GitHub | `http://localhost:3000/auth/github` |
| Google | `http://localhost:3000/auth/google` |

### 3. Start the site

Still in the `site` folder:

```bash
docker compose up -d
npm run db:migrate
npm run dev
```

The site opens at http://localhost:3000. Keep this port, because the plugin looks for the site there.

### 4. Build the plugin

In the root folder:

```bash
npm run watch
```

This build talks to the site on your computer, while `npm run build` makes the one for the hosted site. Import `manifest.json` from the root folder of the repository into Figma, the same way as above.

[site/deploy](site/deploy/README.md) describes how the site runs on a server.

## Project structure

```
Frameport/
├── src/
│   ├── plugin/          reads the Figma file, the only code that uses the Figma API
│   └── core/            JSON description of the design, layer names, checks
│       └── generate/    writes the Nuxt project
├── ui/                  plugin window (Vue)
│   ├── components/
│   └── preview/         runs the generated site inside the plugin
├── site/                website: docs, accounts, saved projects (Nuxt)
│   ├── app/             pages and components
│   ├── server/          API, sign-in, database schema and migrations
│   ├── shared/          types and helpers used by both
│   └── content/         privacy policy and terms
├── docs/                user documentation, also shown on the site
├── test/                unit tests and a sample design in JSON
├── scripts/             measurements and helper scripts
├── manifest.json        plugin manifest for Figma
└── build.mjs            builds the plugin into dist/
```

The plugin first saves the design as plain JSON, and the generator works only with that. It doesn't need Figma, so it can be tested on its own.

## Commands

Run these in the root folder.

| Command | What it does |
|---|---|
| `npm run build` | Builds the plugin for the hosted site and the zip it offers for download |
| `npm run watch` | Builds the plugin for the local site and rebuilds it when a file changes |
| `npm run ui:dev` | Opens the plugin window in the browser with sample data |
| `npm run lint` | Checks code style, `npm run format` fixes it |
| `npm run typecheck` | Checks types |
| `npm test` | Runs the unit tests |
| `npm run generate -- <file.json> <folder>` | Generates a project from a JSON file, without Figma |
| `npm run bench -- <project>` | Compares a generated site with the Figma frames pixel by pixel |
| `npm run metrics -- <project>` | Counts repeated code and arbitrary Tailwind values |

For `bench`, turn on "Bench report" when you export, so that the zip includes the Figma screenshots.

GitHub Actions runs the lint, the type check, the tests and the build on every push to `main`. It also generates a project from the sample design and builds it. If everything passes, the new version of the site goes live.

## Documentation

- [First export](docs/first-export.md)
- [Frames and pages](docs/frames-and-pages.md)
- [Responsive pages](docs/responsive-pages.md)
- [Prototype](docs/prototype.md)
- [Components](docs/components.md)
- [Fonts and images](docs/fonts-and-images.md)
- [Layer notation](docs/notation.md)
- [Issues](docs/issues.md)
- [Running the exported project](docs/run-the-project.md)
- [Saved projects](docs/saved-projects.md)

## License

[MIT](LICENSE)
