# First export

1. Open the Figma page with your frames and run Frameport (sign in the first time, see
   [Install](install.md)). The panel checks the page and shows **N pages · M overlays · K issues**.
2. **Pages** lists what becomes a page and its route; overlays are listed apart.
   Click a page to see it in **Preview**, the site as it will run.
3. Look through **Issues**. Errors stop nothing, but each one is a place where the site will
   differ from the design. Click an issue and the layer is selected on the canvas.
4. **Export**. Give the project a name (it is also the zip file's name), and press Export.

The zip is saved where your browser saves downloads.

## Only some frames

Select frames on the canvas, then tick **Only the selected frames** in the export settings.
The rest of the page is left out, links to it included.

## What is in the zip

```
app/pages/         one .vue file per page
app/components/    sections and repeated blocks
app/layouts/       the header and footer most pages share
app/assets/css/    main.css with your colors and text styles in @theme
public/            images, SVG icons, fonts and videos
FRAMEPORT_WARNINGS.md   what didn't come through, by page and layer
```
