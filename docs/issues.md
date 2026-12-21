# Issues

The **Issues** tab of the panel lists what will differ between the design and the site.
Click an issue to select its layer on the canvas, even on another Figma page or inside an
instance. Fix it in Figma and press ↻ to check again.

The same list goes into `FRAMEPORT_WARNINGS.md` in the export.

| Group | What it means |
|---|---|
| `Notation` | a layer name that looks like notation but isn't right, with a suggestion |
| `Prototype` | a prototype action the site can't do, or one leading nowhere |
| `Pages` | a page drawn for one width only, or two frames that look like one page |
| `Layout` | layers placed by hand that won't adapt to other screens |
| `Fonts` | a font not on Google Fonts: put its files into `public/fonts/` |
| `Naming` | default layer names like `Frame 12` that end up in the code |
| `Colors` | two colors so close they are probably one |
| `Unsupported` | something Figma has and the site doesn't yet |

> Notation errors are the only red ones: a mistyped tag turns a field into a plain box. The rest
> are warnings, and the export works with them.
