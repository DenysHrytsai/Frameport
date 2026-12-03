# Frameport layer notation

For how to set up frames, the prototype and components, see [Preparing a design](preparing-designs.md).

Frameport turns the design and the prototype into code. Figma can express almost everything a
static site needs, with two exceptions: a box you can type into, and a link to a section of
another frame. Those two are marked by the **layer name**. Everything else comes from Figma itself.

Frameport generates markup only. What a field does (a form, validation, sending data) is up to
the developer who takes the project further.

## What works without notation

Use Figma's prototype; Frameport turns it into code on its own.

| In the design | In Figma |
|---|---|
| Links, menus, "Back" | Navigate to / Back / Open link |
| Tabs, accordions, toggles, likes, size or color pickers | component variants + **Change to** |
| Modals, side menus, dropdowns | **Open overlay** / **Close overlay** |
| Jump to a section of the same frame | **Scroll to** |
| Hover and pressed looks | **While hovering / While pressing** → Change to |

## Text fields

| Layer | Name | Generates |
|---|---|---|
| the box you type into | `input:email` | `<input>`; the text inside becomes the placeholder, the box keeps its look |
| | `input:email [email]` | `<input type="email">` |
| | `textarea:message` | multi-line `<textarea>` |

The part in brackets is the input type, the only rule a field takes:
`email`, `tel`, `url`, `password`, `number`, `date`. Without it the type is `text`.
Validation rules (`required`, `min=2`…) are the site's logic, not the design's: they are left out
without a warning.

- `name` becomes the field's `name` attribute: Latin letters, digits, `-`, `_`
  (`delivery-city` → `deliveryCity`).
- Case doesn't matter: `Input:Email` = `input:email`.
- Rename the layer itself (the field box). Renaming a component instance doesn't change the component.
- A mistyped tag or type is reported in the panel and in `FRAMEPORT_WARNINGS.md` with a suggestion
  (`"imput:email": unknown tag, did you mean "input"?`).
- A name like `Step 1: Contacts` is not notation (there is a space around the colon).

```
Contact form            ← a plain frame
  Name                  ← a plain text label
  input:name
  Email
  input:email [email]
  textarea:message
  Send                  ← a plain button; its prototype link stays a link
```

## Links to a section from anywhere

Figma's *Scroll to* only reaches layers of the same frame, so a menu drawn as an overlay
can't scroll the page under it. Name the menu item `scroll:` and the layer to scroll to:

```
scroll:Features
scroll:How it Works      ← the rest of the name, spaces included
```

The link goes to the page that has a layer with that name (its last `/` segment, any case),
scrolls to it and closes the menu. It works from overlays, footers and other pages alike.
The panel reports a name no page has.
