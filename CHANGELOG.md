# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-26

The first version.

### Plugin

- Exports the frames of a Figma page as a Nuxt 4 project with TypeScript and Tailwind CSS 4, in a zip.
- Shows the pages, the code of the selected layer and a list of problems before the export.
- Previews the generated site inside Figma, at every width of the design.
- Can save the export to an account on the Frameport site.
- Can use the team's own Vue components in place of Figma components.

### Generated project

- Routes from top-level frames, and one responsive page from the phone, tablet and desktop frames of the same page.
- Auto Layout as flexbox and grid. Layers placed by hand keep their position and constraints.
- A shared layout for the header and footer, sections, and components with props for repeated blocks.
- Page links, overlays, hover and pressed states, variant switches, scroll links and page transitions from the prototype.
- Light and dark modes from color variables, when the prototype has a button that switches them.
- Colors and text styles as named values in the Tailwind theme.
- Images through Nuxt Image, icons as SVG and Google Fonts served with the site.
- Text fields and links to a section in another frame, set with [layer names](docs/notation.md).
- ESLint, Prettier and type checking, and `FRAMEPORT_WARNINGS.md` with everything that could not be carried over.

### Site

- Documentation and the plugin download.
- Sign-in with Figma, GitHub or Google.
- Saved projects with versions, a live preview, the code and the list of problems.

[0.1.0]: https://github.com/DenysHrytsai/Frameport
