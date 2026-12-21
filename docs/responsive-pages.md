# Responsive pages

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

