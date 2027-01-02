# Plugging in from outside

Install the framework tarballs next to this package. Run `node build.ts` to create the pictures, then `pnpm exec vite build` to bundle the page. The module entry registers saved state and a presentation flag. Import the render entry only in the browser.

## Render looks

Start with a preset and extend its graph. The edge node reads colour and owner textures and writes a border to the screen. A second camera uses the same look on a monitor. The display filter combines a global gain with a strength that drops by half when the player requests less motion.

## Palettes and atlases

The tool module generates eight RGB swatches and a four-tile checker atlas. Register the palette as content and the atlas as an image. The coat material uses the image and draws an enlarged back face for its outline. Enable one material pass and a palette table of 64 in the active tier.

## Character and damage extensions

The character uses six boxes and five joints. Give the rig to the simulation before spawning the actor. Register the mesh with the renderer and release it after its last draw. A hit deforms the surface after skinning and paints the affected patch. Save the hit and detached region in simulation state. Read the sparks flag during presentation so it cannot alter a replay.

The web export rule strips this example and its generated files. Remove the rule to ship it in a game.

## Run the outside checklist

After the framework build, run `node scripts/bridge-pack.ts <empty-folder>` from the framework root.
Choose an output folder outside the working tree.
Copy this package to a child folder beside the resulting archives and manifest. With the other
dependencies cached and the Chromium and WebKit browsers installed, run
`node scripts/bridge-checklist.ts <child-folder>` or `bun scripts/bridge-checklist.ts <child-folder>`
from the framework root. The checklist verifies the digests and installs a disposable copy offline.

For a different extension, keep the same entry files and the result formats of `run.ts` and the page’s
`check` function. Use the extension ID for the look and the prefix of the generated colours and atlas
files. The first offered node draws the edge. The web target must strip the extension. Run only trusted
packages. The report contains the commit, date and counts for B1–B6, B7–B8 and B9–B16 in that order.
A nonzero exit means at least one claim failed or could not run.
