# Install

Frameport is a Figma plugin. It runs in the [Figma desktop app](https://www.figma.com/downloads/).

1. [Download Frameport](/frameport.zip) and unzip it. Keep the folder: Figma runs the plugin from it.
2. Open any design file in the desktop app: **Plugins → Development → Import plugin from manifest…**
   and pick `manifest.json` in that folder.
3. Run it: **Plugins → Development → Frameport**.
4. The first time, press **Sign in**. The Frameport site opens in your browser: sign in with
   Figma, GitHub or Google, press **Connect** and go back to Figma. The plugin stays signed in
   on this computer; **Sign out** is in the menu under your initials. If the browser is signed in
   to a different Frameport account, press **Use another account** before Connect.

To update, download it again and replace the files in the folder.

The plugin reads the design on your computer. Your design is not uploaded unless you turn on
**Save to My projects** when exporting, see [Saved projects](saved-projects.md).

## What you need to run the export

- **Node.js 24** or newer, from [nodejs.org](https://nodejs.org).
- A code editor. Any will do; VS Code knows Vue and Tailwind with its extensions.

You don't need Nuxt installed: the project brings it along.
