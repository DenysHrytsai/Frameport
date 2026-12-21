# Prototype

| In Figma | On the site |
|---|---|
| On click → Navigate to | link to that page |
| Back | the browser's back |
| Open link | external link, new tab |
| Scroll to | smooth scroll to the layer; the address stays as it is |
| Open overlay | a menu or modal over the page; closes with Close overlay, Esc, a click outside (when set) and on navigation |
| Swap overlay | replaces the open overlay |
| Change to (on click) | the component switches to that variant in place |
| While hovering / pressing → Change to | hover and pressed looks (see [Components](components.md)) |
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

## Light and dark

A color variable collection with modes named *Light* and *Dark*, and a
button with the prototype action *Set variable mode* → *Dark* (and one back to *Light*): the
site shows the mode the frames are drawn in, and the button switches it, as in the prototype.
The button can also change its own variant (a moon that becomes a sun) in the same click.
Without such a button the site keeps the drawn colors, whatever the visitor's system theme.
Icons drawn in one color variable change color with the theme.

## Scrolling inside a frame

Prototype → *Overflow scrolling* (horizontal, vertical, both) on a
frame with *Clip content*: a carousel scrolls with the wheel or a swipe, without a scrollbar.

