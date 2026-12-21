# Changelog

All notable changes to Frameport. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Export of Figma frames into a Nuxt 4 + TypeScript + Tailwind v4 project (zip).
- Layout from Auto Layout, absolute positioning with constraints, full-bleed sections on wide screens.
  Page frames placed by hand (no Auto Layout) become a column; a plain "Body" wrapper is dropped;
  cropped images keep their crop.
- Mask groups with a rectangle or ellipse mask: the layers are clipped to the mask's shape.
- Radial gradient fills (`radial-gradient`, center and size from the design; a turned ellipse keeps its radii).
- `scroll:<layer>` notation: links to a section from overlays and other pages; menus hide where nothing opens them.
- "Scroll to" links scroll smoothly and leave the address as it is, like the prototype.
- Interactive components: "While hovering / pressing → Change to" variants become `hover:` / `active:` classes
  (`group-hover:` for the layers inside), with the prototype's transition time.
- Backgrounds (cropped photos, photo + tint, gradients) are Tailwind classes, so each design width can change or drop them.
- "Fix position when scrolling" headers stick to the top (anchors stop below them); "Manual" overlays open where they were placed.
- Overlays open and close with the prototype's animation (Dissolve, Move in / Slide in from a side), duration and easing.
  A fixed-height overlay keeps its height; one as tall as a phone screen at a top or bottom edge (a drawer) fills the screen.
- Color tokens: colors from Figma color variables and styles get their names (`bg-primary`), defined once in `@theme`.
- Text style tokens: Figma text styles become `text-<style>` (size, line height, tracking, weight in `@theme`).
- [docs/frames-and-pages.md](docs/frames-and-pages.md) and the pages next to it: how to set up a design so the site comes out like the prototype.
- Images, SVG icons and Google Fonts in the exported project. Other fonts get `@font-face` rules
  and a `public/fonts/README.md` listing the files to add, with a warning in the panel.
- Prototype: page links, back, external links, overlays, variant switches ("Change to"), scroll links.
- Shared layout (header/footer), section components and reusable UI components with props.
- Layer notation ([docs/notation.md](docs/notation.md)): `input:` / `textarea:` text fields with an input type.
- Responsive pages from mobile, tablet and desktop frames of the same page: tablet classes behind `md:`, desktop behind `lg:`.
- `FRAMEPORT_WARNINGS.md` in the export: everything approximated or skipped, with layer names.
- Plugin UI on Vue + Tailwind, following Figma's light and dark themes.
- Plugin panel: what the selected layer becomes in code, design checks for the page (notation, prototype,
  pages, layout, naming, colors) with click-to-select, a window resizable from its edges that remembers its size.
- Redesigned panel: Pages / Inspect / Issues tabs; a gallery of the routes and overlays with frame previews,
  merged widths and issue counts; each page opens its generated code (page, sections, components, layout)
  with copy; settings for the project name, exporting only the selected frames and bench screenshots.
- New look for the panel and a new logo (the F of Frameport in a #, ice blue), from the Figma design system:
  Geist type, light and dark themes following Figma, a welcome screen, code with line numbers and file tabs,
  Preview / Export code always at the bottom and the export options in a sheet with progress.
- Bench compares any site with the Figma frames: `--site` takes a URL or a folder of built files
  (another tool's export), `--map` points a page to another path; reports are kept per site.
- Live site preview in the panel: a page's Site view runs the generated project itself (its Vue templates,
  Tailwind classes, scripts and mock data) at each design width, with zoom, working links, overlays and cart.
  The preview loads Google Fonts, so the plugin now asks for access to fonts.googleapis.com and fonts.gstatic.com.
- Photos go through `@nuxt/image` (`<NuxtImg>`): WebP at quality 85, a `srcset` sized from the widths the designs
  draw each image at (`sizes="392px lg:520px"`), and `loading="lazy"` below the first 900px of the page.
  Icons and GIFs stay plain `<img>`. Photo backgrounds point at @nuxt/image's WebP at twice the box size
  (`bg-[url(/_ipx/w_880&f_webp&q_85/…)]`), listed in `nitro.prerender.routes` so `nuxt generate` builds them.
- Icon links with a generic layer name ("Icon", "Vector 3") are labelled by where they go (`aria-label="Cart"`,
  "Menu open", "youtube.com"); images with such names, or next to the link's own text, get an empty `alt`.
- Frames named with their width pair up as one page: "Homepage-Desktop", "Homepage-Tab", "Sign Up · Tablet",
  "Home 1440" (only where the frame's width agrees), and "Page"/"Screen"/"Prototype" at the end are dropped.
  A page left with one width names its near miss in Issues ("Same page as "Blog Single" (desktop)?").
- A page drawn inside one frame of its own size (a wrapper) is unwrapped: its sections are the page's own.
- A rotated layer without text (a tilted photo, a decoration) is exported as one picture with the rotation baked in.
  Rotated text and frames with text stay live and turn with `rotate-*`.
- Grid auto layout becomes CSS grid: `grid-cols-*` (or each track: fixed, fill, hug), gaps, `col-span-*` / `row-span-*`,
  `col-start-*` only where CSS wouldn't place a child in its cell by itself, alignment inside the cell.
- Page transitions from the prototype (Dissolve, Smart animate as a fade, Move in / Slide in / Push from a side)
  play when the page opens, with their duration and easing (Nuxt `pageTransition`).
- Gradient text (`bg-clip-text`), angular gradients (`conic-gradient`).
- Video fills: a muted looping `<video>` with the drawn frame as its poster; the file goes to `public/videos/`
  (plugins can't export videos; the panel says where).
- Overflow scrolling (horizontal, vertical, both): the frame scrolls and swipes natively, without a scrollbar;
  its children keep their size.
- Light and Dark modes of color variables, switched by the prototype's "Set variable mode" buttons
  (`setScheme()`, `:root[data-scheme]`); without such a button the site keeps the drawn colors.
  Icons drawn in one color variable are painted by CSS (a mask), so they change with the theme too.
  Nothing is added when the design has no such modes.
- Your components: in Settings, "Button = UButton" per line (saved in the Figma file) turns instances of a
  Figma component into the team's own component, placed as drawn, with its text inside.

### Fixed

- The other icon of a hover look is exported too: "Add to cart" with a plus turning into a check shows the check.
- A custom bezier curve keeps the numbers typed in Figma (`cubic-bezier(0.2,0.8,0.2,1)`, not `0.20000000298…`).
- An overlay reached by "Swap overlay" fades or moves in like one opened from the page.
- Components are numbered without gaps (`Block`, `Block2`, not `Block`, `Block3`): a block repeated only
  inside another component no longer takes a number.
- Page transitions play as in Figma: the new page fades or moves in over the old one, which stays in place
  (the old page used to vanish first, so the new one came in over an empty screen).
- Texts changed in an instance carry over to its other variants (hover, expanded): Figma's override list
  is sometimes empty, so texts are compared with the main component. A hover button kept the variant's
  own label and changed width.
- Text in a clickable block keeps the design's alignment instead of a button's centering.
- A rounded bar that clips its content (a mobile header) no longer collapses in a section of fixed height.
- Text properties of a component (an accordion's "Body", set on the collapsed instance) show in its other
  variants too, as in the prototype.
- A text field drawn in one design only showed at every width: it is hidden where the other designs draw none.
- A hover button on the phone design and the form around it on desktop were made one element, so the
  whole desktop form turned dark on hover: a layer with a hover look is never merged with one without.
- A shared header with variant switches (announcement bar, theme button) goes into the layout.
- Icons in one color variable inside components change with the theme too; icon-only theme buttons get
  an aria-label.
- An icon that is one filled vector showed as a filled square: SVGs get no fill, border or shadow classes.
- Hand-placed pages whose sections sit centered inside page margins become a column too (they stayed
  absolutely positioned at a fixed height); the layout's header and footer are always in flow.
- Export failed with "cannot read property 'direction'" when a narrow design drew the shared footer
  or header by hand: it goes into the layout's column in flow.
- A hand-placed page inside the layout shrank to the screen height, the footer landing mid-page;
  it now ends where its own footer began.
- The gap above a footer that moved into the layout was lost; it stays as the page's padding.
- A picture drawn wider than its frame (cropped by it) was capped at the frame's width.
- Text with "Auto" line height got Tailwind's `leading-normal` (1.5), not the font's own spacing.
- A picture set to "Hug" (a frame with an image fill and nothing inside) had no size; it keeps its
  drawn size.
- A cropped picture partly hidden by its frame was exported as just the visible part, then stretched
  over the whole layer (zoomed in); it's exported whole.
- A fixed-height Auto Layout frame whose content runs past it in the design grew to fit the content,
  pushing what follows down; it keeps its height (other ones still grow, as a minimum).
- An icon clipped entirely out of view in the design failed to export and showed a placeholder; it's
  an empty box of its size.
- Frames named only by their width ("Desktop", "iPad", "Mobile") became three pages; they're one home
  page. iPad and iPhone count as tablet and mobile.
- A tablet design 1024px wide was never shown (desktop took over at 1024px); the desktop now takes over
  above it.
- A hand-placed page whose header is loose layers (a logo, a menu icon) stayed absolutely positioned,
  its sections unpaired with the other widths; the header becomes one row and the page a column.
- A picture gallery captioned in one design only was not matched across widths and was drawn twice;
  a section without text is now matched by its pictures.
- Numbered frames ("01_About") kept the number in the page title and route; a home page named after
  the site ("ShopLite-Home") was not taken as home when the design has no prototype.
- Pictures stretched both ways in a row (an Instagram strip) took their photo's own shape, so the row grew;
  they keep the ratio drawn in the design.
- "Truncate text" on a fixed-height text box without Max lines showed the whole text; it shows the lines
  the box holds, ending with "…".

### Changed

- Google fonts are downloaded at build time and served with the site (`@nuxt/fonts`), with only the
  weights, styles and scripts (latin, latin-ext, cyrillic, greek, vietnamese) the texts use. No stylesheet
  from Google holds the first paint back, and visitors' browsers don't contact Google (symbols outside
  Google's subsets, such as arrows, still come from Google as a small `text=` stylesheet).

- Text drawn without Figma text styles gets a type scale when a size is used often: `text-h1`…`text-h6`,
  `text-body`, `text-small`, `text-caption`, `text-tiny` (a longer scale is named by size, `text-56`), with
  the weight as a class (`font-bold text-body`) instead of `text-[16px] leading-[1.5] tracking-[…]`.

- Standard Tailwind classes where a value has one: spacing in 2px steps (`gap-2.5`, `py-3.5`), the radius
  scale (`rounded-md`, `rounded-lg`), pixel line heights (`leading-6.5`), durations and delays
  (`duration-200`). Other values stay arbitrary.
- A photo with "Lock aspect ratio" that fills its parent's width keeps its proportions (`aspect-4/5`),
  so copies of a card at different widths become one component instead of `ProductCard2`, `ProductCard3`.
- Components whose copies are named after their own content ("Tops", "Founded in Opole") and sit side by
  side in a list are named after the list instead (`Chip`, `Stat`, `CategoryItem`).
- A component is not named after the text it shows ("До оформлення" -> `Button`, not `DoOformlennia`).
- Circles get `rounded-full` instead of `rounded-[50%]`.
- A page's own Overflow scrolling adds no scroll box: the page scrolls as the window does.
- A fully transparent fill (a hotspot's) adds no background class and no color token.
- A line break typed as a carriage return in Figma no longer breaks the generated template (typecheck).
- Lighthouse basics in the generated site: built JS and CSS are served compressed (`compressPublicAssets`),
  `<html lang>` is guessed from the texts, every page gets a meta description (its longest text), and
  heading levels never skip one (a title right after the `h1` is an `h2`).
- A section drawn the same on several pages (brand logos, an Instagram strip) is one component named
  without the page (`SectionsInstagram`), not a copy per page.
- Leaner generated classes: "Clip content" only where it cuts something, no `items-start` / `w-full` where
  the column stretches its children anyway, and equal cards filling a row become `grid grid-cols-N`.
  Pages look the same at the design widths.
- Colors used three times or more without a Figma variable get a name for their use (`text-ink`,
  `bg-surface`, `border-line`; `white`/`black` are Tailwind's own). The most used font is the page font
  (`--font-sans`) and needs no class. Full-width padding is a `px-page-24/1440` utility instead of a long
  arbitrary value.
- Semantic markup: a thin line drawn as a rectangle is an `<hr>`; a row or grid of three or more copies of
  one block is a `<ul>` with the block's root as `<li>`; heading levels skip none (without 32px+ headings
  below the `<h1>`, 24px ones are `<h2>`).
- Names: a section doesn't repeat its page's words (`Cart`, not `CartCart`); layers Figma named itself
  (`Frame 12`) give a plain name (`Card`, `CartSection`); a text prop named after one copy's text is `text`.
- The exported project comes with ESLint (`@nuxt/eslint`) and Prettier (with the Tailwind class sorter):
  `npm run lint`, `npm run typecheck` and `npm run format`. Its code passes the first two as generated;
  attributes are in Vue's usual order (listeners last, props hyphenated) and stay on one line.
  CI lints and typechecks a generated project.
- A hoverable component inside another one (a button on a card) reacts to its own hover only
  (a named group, `group/button`); hovering the card no longer changes the button.
- Spring easings (Gentle, Quick, Bouncy, Slow, custom springs) are drawn as CSS `linear()` curves in
  `@theme` (`ease-bouncy`), so a bouncy transition still overshoots; they were `ease-out` before.
- A hover or pressed variant with other words or another icon in a layer shows them in its place.
- "After delay": a page or overlay frame runs its action after that time (a splash screen, a toast that
  closes), a variant moves on to the next one by itself (a carousel). "Mouse enter" / "Mouse leave" delays
  hold the hover look (`hover:delay-[…]`, `delay-[…]`).
- Hover and press looks use the prototype transition's easing too (`ease-in`, a custom curve), not only its duration.
- Shared layout: a header or footer that differs between pages by a layer or two (the current menu item's
  underline, a cart count) still goes into the layout, with those layers shown on their pages only
  (`v-if` on the route). Narrow designs' own headers (a burger bar) join the layout too.
  A layer without a link to the page it's on (the logo on the home page) is the same layer; a header
  fixed to the top, which Figma lists last, is found too.
- An *Inside* border no longer makes a frame bigger: the padding gives its width back.
- Text styles drop a group all of them share (`Brand/H1` → `text-h1`).
- Symbols Google Fonts' subsets leave out (`→`, `←`) come from the design's font (a `text=` stylesheet),
  not a fallback font.
- Validation rules in field notation (`[required, min=2]`) are left out without a warning.

- Selecting frames no longer limits the export by itself: turn on "Only the selected frames" in the settings.
