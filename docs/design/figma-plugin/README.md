# MapMeet Liquid Glass builder

A local Figma plugin that finishes the
[design file](https://www.figma.com/design/BtI8ewO7sY0ZCwLbool0Tp). The file
already holds the variables, styles, component library and the 27 main-screen
frames. This plugin adds the rest, built from those same components:

| Section | What it adds |
| --- | --- |
| 01 — Design System | Colour, type, spacing, radius, glass and icon specimens |
| 02 — Navigation | Tab bar states, floating controls, behaviour notes |
| 04 — Secondary Screens | 31 screens, 5 of them again in dark |
| 05 — Modals & Components | 33 sheets, dialogs and states, 4 of them again in dark |

## Run it

It needs the Figma desktop app; the browser version cannot load local plugins.

1. Open the design file.
2. Choose **Plugins → Development → Import plugin from manifest…**
3. Pick `docs/design/figma-plugin/manifest.json`.
4. Run **Plugins → Development → MapMeet Liquid Glass builder**.

It is safe to run again. A section that already exists is skipped, and a section
that fails halfway is removed, so the next run starts clean. It makes no network
requests and touches nothing outside its own sections.

It has been type-checked and run against a mock of the Figma API, not yet in
Figma itself. If it stops, the message names the section and the reason.

## Change it

Edit `src/`, then run `./build.sh`, which joins the files into `code.js`.
