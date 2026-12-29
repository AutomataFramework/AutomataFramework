---
name: author-2d-scene
description: Use when composing, lighting and polishing a layered 2D scene at its playing size.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Author a 2D scene

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

Choose a palette and one light direction first. In Lantern Bay a cool moon leads the eye to warm lamps.
Block in three values and reserve the brightest pair for the action. These swatches come from its painted coast.

```ts
const dark = '#14162e',
  ink = '#202043',
  stone = '#514467',
  gold = '#ffbd68',
  light = '#fff1ac'
```

## Build from planes

Sketch the route at game resolution. Place a quiet distant plane behind the playable island. Frame its edges
with the near shore. Scroll both ways to catch gaps. Keep collisions on the play plane.
From the Lantern Bay scene, copy these entries into a scene of kind `scene2D`.

```ts
const planes = [
  { id: 'water', parallax: 0.4, depth: -1.5, haze: 0, castsShadow: false, receivesLight: false },
  { id: 'island', parallax: 1, depth: 0, haze: 0, castsShadow: false, receivesLight: true },
  { id: 'shore', parallax: 1.25, depth: 0.7, haze: 0, castsShadow: true, receivesLight: true },
]
```

Register a 3D look alongside `module2D`. Use `shading: 'lit'` on receiving sprites. At 16 pixels per metre,
a lamp with range 3 reaches 48 pixels. Start with one and check falloff before placing the others.

```ts
function lantern(lumens: number) {
  return {
    light3D: { type: 'point', id: 'lantern', position3D: { x: 0, y: 0, z: 0.65 }, lumens, colour: '#ffac40', range: 3 },
  }
}
```

Paint surface normals alongside the colour pixels. Start flat, tilt the lit rim toward the source and the far
edge away. Move a test lamp across the stone. A highlight that moves backwards means an axis is flipped.
Keep emissive windows bright when the lamp goes out. Check shadows against the chosen direction.

## Pose and time

At small size, fill the figure with one ink. Separate the hand from the torso and show the planted foot.
Compare anticipation, contact and recovery side by side. If two poses merge, change the silhouette first.
Use the feel table to pair a single contact event with a short sound and a small camera kick. Tune one value
per replay. Check with sound off and reduced motion on. A resting object should trigger nothing.

## Look round

Render with `npm run build` and `npm run shot`. Compare the result with the reference at real playing size.
Name the three weakest things you can see, fix them and render again. Repeat until a round finds none.
