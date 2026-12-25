# Frameport

Frameport is a Figma plugin that turns a design into a Nuxt 4 project with TypeScript and Tailwind CSS 4. You run it on a Figma page, it exports a zip, and after `npm install` and `npm run dev` the site is running on your computer.

The code is meant to be worked on afterwards. Top-level frames become pages with their own routes. The header and footer that pages share go into a layout, repeated blocks become components, and colors and text styles get names in the Tailwind theme. If you draw the same page for phone, tablet and desktop, the frames are merged into one responsive page. Links, overlays, hover states and variant switches come from the Figma prototype.

It only generates what is in the design. Form validation, data and API calls are left to the developer. When something can't be carried over, it is listed in the plugin and in a file inside the zip, so you know where to look.

This is my engineering thesis project at Opole University of Technology.

## Using the plugin

The plugin isn't published in Figma Community, so for now you build it yourself. You need Node.js 24 or newer and the Figma desktop app.

```bash
npm install
npm run build
```

Then open any design file in Figma, choose Plugins → Development → Import plugin from manifest, and pick `manifest.json` from this folder.

The plugin asks you to sign in through the Frameport site before you can export. The site isn't hosted anywhere yet, so start it locally first, as described below.

How to prepare a design, what the plugin reads from it and what it doesn't support is written up in [docs](docs/first-export.md). Only text fields and links to a section in another frame need a [layer name](docs/notation.md), because Figma has no way to express them.

## Running the site

The site has the documentation, the accounts and the library of saved projects. It is a separate Nuxt app in the `site` folder and needs Docker for its PostgreSQL database.

Go to the folder, install the packages and copy the example settings:

```bash
cd site
npm install
cp .env.example .env
```

Sign-in works through Figma, GitHub or Google, and one of them is enough. Register an OAuth app with the one you choose, set its callback URL to `http://localhost:3000/auth/github` (or `/auth/figma`, `/auth/google`), and put the client ID and secret in `.env`. The links to the right pages are in that file.

Then start the database, create the tables and run the site:

```bash
docker compose up -d
npm run db:migrate
npm run dev
```

It opens at http://localhost:3000. Keep that port, because the plugin looks for the site there.

## Development

The code that reads the Figma file is in `src/plugin`. It produces a plain JSON description of the design, and the generator in `src/core` turns that into project files without touching the Figma API. This is why the generator can be tested without Figma. The plugin window is a small Vue app in `ui`, and `npm run ui:dev` opens it in the browser with sample data.

Before committing, run the same checks as the CI:

```bash
npm run lint
npm run typecheck
npm test
```

The CI also generates a project from `test/fixtures/sample.ir.json` and builds it, which catches cases where every test passes but the generated site doesn't compile.

Two scripts measure the result. `npm run bench -- <project>` takes screenshots of a generated site and compares them with the Figma frames pixel by pixel. Turn on "Bench report" when exporting, otherwise the zip has nothing to compare with. `npm run metrics -- <project>` counts things like repeated code and arbitrary Tailwind values.

## License

MIT, see [LICENSE](LICENSE).
