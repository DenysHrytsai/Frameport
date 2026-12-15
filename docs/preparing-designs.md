# Preparing a design for Frameport

Frameport turns Figma frames into a Nuxt site that looks and behaves like the prototype.
It reads what the design already says: Auto Layout, the prototype, components, variables and
styles. The better a design uses them, the closer the site is to it, on every screen width.

This page lists what Frameport understands and how to set it up. The panel of the plugin
checks most of it and points at the layer when something is off.

## Pages

**One top-level frame = one page.** Frames can sit inside Figma sections; Frameport looks
inside them. A frame whose name starts with `_` is skipped (`_Draft`, `_Components`).

**The page name is the last part of the frame name**, after the last `/`. It gives the
route: `Shop / Catalog` → `/catalog`.

**The home page** (`/`) is the frame where the prototype's flow starts. Without a flow, a
frame named Home, Index, Main, Homepage or Landing; otherwise the first frame.

## Screen widths

Draw a page once per width and **give the frames the same page name**; Frameport merges
them into one responsive page:

```
Mobile / Home       → the base design
Tablet / Home       → from 768px (Tailwind md)
Desktop / Home      → from 1024px (Tailwind lg)
```

The width word (`Mobile`, `Phone`, `Tablet`, `Desktop`, `Web`) goes **before** the page name.
Without one, the frame width decides: under 768 is mobile, under 1024 tablet, the rest desktop.
A frame named only `Desktop` is a page called "Desktop", not the desktop version of a page.

Layers are matched between the designs by content (texts, images) and by name. Matching works
best when the designs have the **same sections, in the same order, with the same names**
(`Hero`, `Features`, `Pricing` on every width). A layer drawn for one width only is shown at
that width only.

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
4. **Ctrl + Alt + K**: make it a component; add Hover and Pressed variants (below).

Not: a rectangle with a separate text on top of it. On the site those are two layers laid over
each other by eye; the label won't center and the button won't grow with it.

## Prototype

| In Figma | On the site |
|---|---|
| On click → Navigate to | link to that page |
| Back | the browser's back |
| Open link | external link, new tab |
| Scroll to | smooth scroll to the layer; the address stays as it is |
| Open overlay | a menu or modal over the page; closes with Close overlay, Esc, a click outside (when set) and on navigation |
| Swap overlay | replaces the open overlay |
| Change to (on click) | the component switches to that variant in place |
| While hovering / pressing → Change to | hover and pressed looks (below) |
| Mouse enter / Mouse leave with a delay | the hover look waits that long before changing (and changing back) |
| After delay | on a frame: the action runs once the page or overlay has been open that long (a splash screen); on a variant: the next variant shows by itself (a carousel) |
| Fix position when scrolling | the layer stays on screen (a header sticks to the top) |

**Overlays.** Draw the menu or modal as its own top-level frame and open it with
*Open overlay*: it becomes a component, not a page. Its position (Center, Top left… or
*Manual*, placed under the header), background and *Close when clicking outside* are kept.
An overlay as wide as the page it opens from is full width on the site. The animation
(*Dissolve*, *Move in*, *Slide in* with a direction, duration, easing; springs like *Bouncy*
keep their bounce) plays when it opens
and backwards when it closes. A frame reached with *Navigate to* instead is a page of its own.

**A header that stays on screen.** In a frame with Auto Layout:

1. Header → *Absolute position* (Design → Position), X 0, Y 0, constraints Left & Right, Top.
2. Prototype → Scroll behavior → Position → **Fixed (stay in place)**.
3. Page frame → top padding = the header's height, so the first section isn't under it.

*Sticky* isn't readable by plugins, so Frameport can't see it; use *Fixed*.

**Scrolling from a menu.** *Scroll to* only reaches layers of the same frame, so a menu drawn
as an overlay can't scroll the page under it. Name its items `scroll:Features`,
`scroll:Pricing`… (see [notation](notation.md#links-to-a-section-from-anywhere)).

## Components and states

**Repeat with instances, not copies.** Repeated blocks become Vue components with props; an
instance of one component is recognized for sure, while copies are only matched by their look.

**Hover and pressed looks.** On the component's default variant:
*While hovering → Change to → Hover* (and *While pressing → Change to → Pressed*). Frameport
compares the variants and turns the differences into `hover:` / `active:` classes, with the
transition's duration and easing. Other words or another icon in the hover variant (same
layer, same place) are shown instead on hover. A hoverable component inside another one (a button
on a card) reacts to its own hover only. A layer that should appear on hover (an underline): keep it in both
variants, **Opacity 0 %** in the default one; a layer hidden with the eye isn't in the design
Frameport reads.

The component set itself lives outside the page frames (or on its own Figma page); on the pages
there are only its instances.

## Colors and text styles

Colors from **color variables** or **color styles** and texts with a **text style** keep their
names in the code: `Colors/Primary` → `bg-primary`, `Heading/H2` → `text-heading-h2`, defined
once in `@theme`; a group every style sits in (`Brand/H1`, `Brand/Label`) is left out: `text-h1`.
Values stay exactly as designed.

Without a variable or style, a color used three times or more is named for what it mostly
colors: `text-ink` (text), `bg-surface` (backgrounds), `border-line` (borders), numbered by use
(`ink-2`…); white and black are Tailwind's own `white` and `black`. Rarer colors are written as
values (`bg-[#7d5ba6]`). Text sizes without a text style stay values: naming them would invent a
type scale the design doesn't have. The font most of the text uses is the page font
(`--font-sans`), so texts set in it need no `font-*` class.

## Fonts and images

- **Google Fonts** are linked, with symbols their subsets leave out (`→`, `←`) loaded on their own.
  Other fonts get `@font-face` rules and a list of the files to put
  into `public/fonts/`; the panel warns about them.
- **Images** keep their fill mode and *Crop*. Vector layers become SVG files; what lies outside
  the page frame is cut off, as in Figma.

**Your own components.** If the team already has a `Button` in code, write `Button = UButton`
under **Settings → Your components** (one per line; saved in the Figma file). Instances of the
Figma component `Button` then become `<UButton>` with their text inside, placed as drawn; the
look is your component's. Variant properties aren't passed as props yet.

**Light and dark.** A color variable collection with modes named *Light* and *Dark*, and a
button with the prototype action *Set variable mode* → *Dark* (and one back to *Light*): the
site shows the mode the frames are drawn in, and the button switches it, as in the prototype.
The button can also change its own variant (a moon that becomes a sun) in the same click.
Without such a button the site keeps the drawn colors, whatever the visitor's system theme.
Icons drawn in one color variable change color with the theme.

**Scrolling inside a frame.** Prototype → *Overflow scrolling* (horizontal, vertical, both) on a
frame with *Clip content*: a carousel scrolls with the wheel or a swipe, without a scrollbar.

**Video.** A video fill becomes a muted looping `<video>`; plugins can't export the file, so put
it where the panel says (`public/videos/<layer>.mp4`).

## Not carried over yet

- Masks other than a rectangle or ellipse.
- *Smart animate* (plays as Dissolve), *After delay* → *Scroll to*, mouse drag (swipe and wheel
  work), key triggers, going back plays the page's entrance again, prototype variables and
  conditions (app logic is the developer's part).

The panel lists what applies to the current page, under **Issues**.
