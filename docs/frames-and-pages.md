# Frames and pages

Frameport turns Figma frames into a Nuxt site that looks and behaves like the prototype.
It reads what the design already says: Auto Layout, the prototype, components, variables and
styles. The better a design uses them, the closer the site is to it, on every screen width.

These pages list what Frameport understands and how to set it up. The panel of the plugin
checks most of it and points at the layer when something is off.

## Pages

**One top-level frame = one page.** Frames can sit inside Figma sections; Frameport looks
inside them. A frame whose name starts with `_` is skipped (`_Draft`, `_Components`).

**The page name is the last part of the frame name**, after the last `/`. It gives the
route: `Shop / Catalog` → `/catalog`.

**The home page** (`/`) is the frame where the prototype's flow starts. Without a flow, a
frame named Home, Index, Main, Homepage or Landing; otherwise the first frame.

## Structure

**Use frames with Auto Layout for everything that is a block**: the page, its sections,
cards, buttons, navigation. A frame with Auto Layout becomes a flex box that grows with its
content and adapts to the screen. Layers placed by hand stay where they were drawn and can't
adapt.

- **Page frame**: Auto Layout, vertical. Frameport also handles a page placed by hand when its
  sections span its width and sit one under another, but Auto Layout is clearer.
- **Sizes**: *Fill* stretches, *Hug* follows the content, *Fixed* keeps the size. A section as
  wide as the page is full width on the site even when it hugs.
- **Groups** only for vector graphics: icons, logos. They become SVG files.
- **A plain wrapper** around all the sections (`Body`, without fill, border or padding) is
  dropped; its sections become the page's own.
- **Header and footer**: the first and last sections that most pages share go into one layout.
  Draw them the same on every page; an "active" look on the current page's menu item, and no
  link to the page you're on (the logo on the home page, the cart on the cart page), are fine.
  A link here and none there, on other layers, makes them different headers.
- **Borders** (*Inside*) don't change a frame's size, as in Figma.
- **Names** end up in the code: component names, anchors, alt texts. `Hero`, `Product card`,
  `Button / Primary` read well; `Frame 1261153791` doesn't. The panel lists default names.

### A button, for example

1. Type the label, press **Shift + A**: the text is wrapped in an Auto Layout frame.
2. Give the frame its fill, padding, corner radius and border; Hug or Fill for the width.
3. Put the icon next to the label in the same frame; the gap spaces them.
4. **Ctrl + Alt + K**: make it a component; add Hover and Pressed variants (see [Components](components.md)).

Not: a rectangle with a separate text on top of it. On the site those are two layers laid over
each other by eye; the label won't center and the button won't grow with it.

