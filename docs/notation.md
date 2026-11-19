# Frameport layer notation

For how to set up frames, the prototype and components, see [Preparing a design](preparing-designs.md).

Figma describes how a design **looks** and, through the prototype, where clicks **lead**.
It has no way to say "this is an email field" or "this list comes from data".
Frameport fills that gap with a small convention for **layer names**.

Layers without notation are generated as plain markup, exactly as before.
Notation only adds behavior, so you tag just the layers that need it.

## Syntax

```
tag:name [rules]
```

| Part | Meaning | Example |
|---|---|---|
| `tag` | what the layer is | `input`, `list`, `button` |
| `name` | its name in code: Latin letters, digits, `-`, `_` | `email`, `firstName`, `delivery-city` |
| `[rules]` | optional, comma-separated | `[required, email, min=8]` |

- Case doesn't matter: `Input:Email` = `input:email`.
- Spaces inside the brackets are fine: `[ required , min = 8 ]`.
- Rename the layer itself (the field box, the button). Renaming a component instance
  doesn't change the component.
- A mistyped tag or rule is not silently ignored: it shows up in `FRAMEPORT_WARNINGS.md`
  with a suggestion (`"imput:email": unknown tag, did you mean "input"?`).

## What works without notation

Use Figma's prototype; Frameport turns it into code on its own.

| In the design | In Figma |
|---|---|
| Links, menus, "Back" | Navigate to / Back / Open link |
| Tabs, accordions, toggles, likes, size or color pickers | component variants + **Change to** |
| Modals, side menus, dropdowns | **Open overlay** / **Close overlay** |
| Jump to a section | **Scroll to** |

## Forms

| Layer | Name | Generates |
|---|---|---|
| frame holding **all** the fields **and** the submit button | `form:checkout` | `<form>`, a typed data model and a service |
| the box you type into | `input:email [required, email]` | `<input>` bound to the form; the text inside becomes the placeholder |
| | `textarea:comment` | multi-line input |
| | `select:city [options=Kyiv\|Lviv\|Odesa]` | drop-down; the text inside is the placeholder |
| group of options | `radio:delivery` | one radio option per child layer; its text is the value |
| the row: box + its text | `checkbox:agree [required]` | checkbox; the text is its label, so clicking the text toggles it too |
| text under a field | `error:email` | the field's error message, shown only while the field is invalid |
| button | `button:submit` | submits the form, shows a busy state while sending |
| frame inside the form | `state:success` / `state:error` | shown after sending succeeds / fails |

### States you didn't draw

A design usually shows a field in one state only. Frameport fills in the rest:

| State | Without a design for it | With a design for it |
|---|---|---|
| checkbox / radio checked | the box fills with its border color and gets a white tick (radio: a dot) | the `Checked` variant |
| field invalid | border turns red, `error:` text appears | the `Error` variant |
| field focused | the browser's focus ring | the `Focus` variant |

To draw a state yourself, make the field (or checkbox, radio option) a **component with
variants** and name the variant values like this: `State=Default`, `State=Checked`,
`State=Error`, `State=Focus`. A boolean property works for checkboxes too: `Checked=true`.

### Field rules

| Rule | Meaning |
|---|---|
| `required` | must not be empty (checkbox: must be checked) |
| `email`, `tel`, `url`, `password`, `number`, `date`, `file` | input type |
| `min=N`, `max=N` | length for text, value for `number` |
| `options=A\|B\|C` | choices for `select` |

### Example

```
form:checkout
  Name                              ← plain text label, no tag needed
  input:name [required, min=2]
  error:name                        ← "Enter your name"
  Email
  input:email [required, email]
  error:email
  select:city [required, options=Kyiv|Lviv|Odesa]
  radio:delivery
    Nova Poshta
    Courier
  checkbox:agree [required]
  button:submit                     ← prototype: Navigate to "Order confirmation"
  state:error                       ← "Something went wrong, try again"
```

## Lists

| Layer | Name | Generates |
|---|---|---|
| container of repeated items | `list:products` | a loop over `mocks/products.json`, loaded through a service |
| input | `search:products` | filters `list:products` by its text |
| container scrolled sideways | `carousel:reviews` | a slider with snap scrolling |
| buttons | `button:prev:reviews` / `button:next:reviews` | slider arrows |

The **first item** of a list is the template. **Every item** becomes a row of mock data:
draw three products, get three products in `mocks/products.json`.
Texts that are the same in every item (like "View product →") stay in the template, not in the data.

## Data comes from layer names

Inside an item, texts and images are data fields **named after their layers**.
`Product / Price` and `price` both mean the field `price` (the last part of the name counts).

**Same layer names = the same field.** That's how data moves between places:
a product card with `name`, `price`, `image` and a cart row with `name`, `price`, `image`
show the same product.

Keep field names short and Latin: `name`, `price`, `image`, `color`, `size`.
If items name a layer after its content (`Image / Blue shirt`, `Image / Red shirt`), Frameport
matches those layers by their order instead — it works, but naming them `image` is clearer.
A link on an item (the prototype's *Navigate to*) becomes its `to` field.

## Collections (cart, favorites, compare…)

A collection is any named list the visitor fills in. It is kept in `localStorage`.

| Layer | Name | Generates |
|---|---|---|
| block outside a list holding one item's data | `item:product` | the item the buttons inside it act on (e.g. a product page) |
| button | `button:add:cart` | add the item around the button |
| | `button:remove:cart` | remove it |
| | `button:inc:cart` / `button:dec:cart` | quantity + / − |
| text | `count:cart` | number of items: the first number in the text is replaced (`CART (0)` → `CART (2)`) |
| text | `total:cart` | sum of `price × quantity` (items need a `price` field), keeping the text around the number (`1 800 грн`) |
| text in a list row | `quantity` | the item's quantity |
| list | `list:cart` | shows the collection's items instead of mock data |
| frame | `state:empty:cart` | shown while the collection is empty (the list is hidden) |

A button acts on the item around it: the list item it sits in, or the nearest `item:` block.
Items are told apart by their first text field (usually the name).

### Example

```
item:product                        ← product page
  image
  name                              ← "WHO IF NOT US"
  price                             ← "900 грн"
  button:add:cart                   ← prototype: Navigate to "Cart"

list:cart                           ← cart page
  Cart row
    image  name  price
    button:dec:cart  quantity  button:inc:cart
    button:remove:cart
total:cart                          ← "1 800 грн"
state:empty:cart                    ← "Your cart is empty"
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

## Notation and the prototype together

The tag runs first, then the prototype's action:

- `button:add:cart` + *Navigate to Cart* → adds the item, then opens the cart.
- `button:submit` + *Navigate to Order confirmation* → validates; on errors stays and shows
  them; otherwise sends the data and opens the confirmation page after success.
- A button without a tag behaves exactly as its prototype says.

## Generated code

| Notation | Files |
|---|---|
| `form:checkout` | `app/types/checkout.ts`, `app/services/checkout.ts` |
| `list:products` | `mocks/products.json`, `app/types/products.ts`, `app/services/products.ts` |
| collections | `app/composables/useCollection.ts` |
| all services | `app/composables/useApi.ts` (base URL from `runtimeConfig.public.apiBase`) |

Services return mock data with a `// TODO: replace with useApi(...)` note.
Connecting a real backend means editing `app/services/` only.
