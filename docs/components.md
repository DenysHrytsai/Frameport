# Components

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

## Your own components

If the team already has a `Button` in code, write `Button = UButton`
under **Settings → Your components** (one per line; saved in the Figma file). Instances of the
Figma component `Button` then become `<UButton>` with their text inside, placed as drawn; the
look is your component's. Variant properties aren't passed as props yet.

