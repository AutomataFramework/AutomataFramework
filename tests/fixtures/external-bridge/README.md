# Plugging in from outside

Install the framework tarballs next to this package. Run `node build.ts` to create the pictures, then `pnpm exec vite build` to bundle the page. The module entry registers saved state and a presentation flag. Import the render entry only in the browser.

## Render looks

Start with a preset and extend its graph. The edge node reads colour and owner textures and writes a border to the screen. A second camera uses the same look on a monitor. The display filter combines a global gain with a strength that drops by half when the player requests less motion.

## Palettes and atlases

The tool module generates eight RGB swatches and a four-tile checker atlas. Register the palette as content and the atlas as an image. The coat material uses the image and draws an enlarged back face for its outline. Enable one material pass and a palette table of 64 in the active tier.

## Character and damage extensions

The character uses six boxes and five joints. Give the rig to the simulation before spawning the actor. Register the mesh with the renderer and release it after its last draw. A hit deforms the surface after skinning and paints the affected patch. Save the hit and detached region in simulation state. Read the sparks flag during presentation so it cannot alter a replay.

The web export rule strips this example and its generated files. Remove the rule to ship it in a game.
