---
name: make-pixel-art
description: Use when drawing or preparing pixel art for sprites, tiles or textures embedded in a model.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Make pixel art

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

## Draw at native size

Block in a solid silhouette. Check it at 1× before adding detail. Keep the strongest light and dark contrasts
on characters and foreground objects. Narrow the value range of distant planes.

Share ramps across the sheet or scene. Start with 4 to 6 tones per hue and 16 to 32 colours in all.
Shift shadows towards cooler, more saturated hues and highlights towards warmer, brighter ones.
Avoid mixing in pure black or white.

- Pick one light direction. Shade planes facing away from it. Avoid pillow shading that darkens every edge.
- Group pixels into clusters. Remove stray dots. For a smooth bend, shorten each run in order, as in
  `4-3-2-1`. A jump back to a longer run in `3-1-2-1` makes a kink.
- Avoid banding. Never trace a staircase with a parallel strip of even width. Break up the inner edge.
- For selective outlining (sel-out), tint dark outlines on the lit side and save the darkest ink for shadow.
- Dither sparingly for a subtle gradient or texture. Keep checkerboards off small sprites.

## Check tiles and motion

Use one pixel density for all sprites and tiles on screen. Align them to the same grid and scale them
by the same whole number. Draw turns by hand. Never rotate the artwork or stretch it by a fraction of a pixel.
Surround each tile with its neighbours. Check all four seams and the corners where four tiles meet.

Give anticipation, contact and recovery distinct silhouettes at 1×. For a sub-pixel shift of a bright stripe
to the right, lighten its right edge and darken its left by one shade. Keep the sprite on whole pixels.

## Prepare generated pixel art

For a listed image, `automata asset brief sprite <id>` followed by `automata asset generate <id>` saves the picture
and, with clearance, marks its origin and runs `asset prepare`.

Every generated pixel picture must pass the quantized pipeline before use. Keep the original outside the game.
Choose a grid size and a colour limit. Use a fixed palette for sprites that share ramps.

1. Stage a PNG and list its id, image kind and relative path under assets in `public/automata.json`.
   For a listed GLB, identify every embedded pixel texture by name or index and use PNG for each.
2. Run `automata asset prepare --file <path>` (`asset_prepare` with `file` relative to public).
   This creates settings in `public/content/assets/<id>.meta.json`. Check `pixelArt` for a picture or
   `images` entries for a model. Mark generated inputs with `origin` set to `ai` and retain `rawSha256`.
   Set `maxColours` to a positive integer, for example 16. Set `palette` to a palette reference if needed.
   Leave `cell` absent for automatic grid detection or give the original drawn pixel width.
3. Restore the original bytes to the staging path after changing settings. Run preparation again.
   The cleaner finds the grid, reduces each cell to one pixel, makes alpha fully clear or opaque and
   quantizes colours. A finished PNG that passes all checks can stay byte-identical.
4. Run `npm run check`. Fix any off-palette colours, excess colours, partly transparent edges or oversized
   cells at the source and prepare again. Never remove the mark to pass. Inspect at native size against light
   and dark backgrounds before using the prepared file. Keep its settings and provenance with it.

For a custom importer use the same pipeline from @automataframework/art/pixels.

```ts
import { cleanPixelArt, checkPixelArt, type Picture } from '@automataframework/art/pixels'

async function prepareSprite(source: Picture) {
  const request = { maxColours: 16 }
  const { picture } = await cleanPixelArt(source, request)
  const problems = checkPixelArt(picture, request)
  if (problems.length) throw Error(problems.map((problem) => problem.message).join('\n'))
  return picture
}
```
