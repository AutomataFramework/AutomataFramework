# Cloth and secondary motion

Install `@automataframework/cloth` and list it in the game's `extensions` array. The extension moves hair, hems and `springBone` animation chains during drawing. The simulation never reads back the offsets. A game that assembles modules by hand can supply wind instead.

```ts
import { cloth } from '@automataframework/cloth'

const motion = cloth({ wind: (tick) => 12 * Math.sin(tick * 0.07) })
// Include motion in the game's modules alongside module3D.
```

Use a stable owner for each copy when passing matrices to `drawFigure`. Call `motion.reset()` after a cut. The solver advances up to eight missed ticks. It resets after a larger gap or a backwards seek. Hair roots slide along the scalp by up to 4 mm. Each guide responds more slowly toward the tip. Pass a vector such as `{ x: 0, y: 0, z: 6 }` for a gust along Z. Reduced motion and turning off `cloth:motion` hold hair and garment particles at rest.

## Collisions

Rebuild authored figures and their splats to include body capsules. Hair and cloth follow the pose of the torso, shoulders, arms and legs. For a shaped base figure, `bodyColliders(body)` from `@automataframework/characters/author` returns bind-pose capsules indexed by rig joint.

Sheets use up to 16 colliders on both compute and fallback paths. Scene colliders come first, followed by per-copy shapes and then body capsules. The default figures use 13 body capsules.

Give an object a `clothCollider` trait. Shapes use metres in the object's local pose. Without a pose, the coordinates are in drawing space. A capsule runs from `offset3D` to `tail3D`. A plane faces along `normal3D`.

```ts
import { clothCollider } from '@automataframework/cloth'
import { attachTo } from '@automataframework/3d/scene'

const guard = simulation.spawn(clothCollider({ shape: 'ball', radius: 0.08 }))
attachTo(simulation, guard, actor, 'shoulder')
```

The socket must exist on the figure. To limit collisions to one drawn copy, pass drawing-space shapes in the `colliders` option of `drawFigure`.

## Cloth sheets

Tag the panel's spring particles in the model's `automataCloth` lattice with the same `panel` name. List those springs in row-major order and bind the mesh or splat weights to their particle indices. The grid includes its pinned edge. For example, a skirt with 32 springs can use this component on the entity passed to `drawFigure`.

```ts
import { clothSheet } from '@automataframework/cloth'

const actor = simulation.spawn(clothSheet({
  panel: 'skirt', columns: 8, rows: 4, pinned: 'top',
  stiffness: 0.9, damping: 0.05, wind: 1,
}))
```

Rows near the pinned edge resist stretching and lose momentum faster. The free edge keeps the configured stiffness and damping. Each dimension accepts 2 to 32 particles. Use `top`, `bottom`, `left` or `right` to pin an edge. The sheet's `wind` scales both stage wind and the tick callback. With `wind: 1`, the callback above peaks at a fifth of gravity, about the same push as stage wind at 2 metres per second along the x-axis.

WebGPU advances up to four sheets and four ticks per frame. Additional sheets, low quality and WebGL2 use spring chains from the pinned edge. The stage lists these panels under `cloth.sheet` in `lowered()`. Only the drawing keeps the evolving particle positions.

## Inspect a garment

Choose **List spring chains** on an `outfit3D` file or run `automata cloth-chains --key content/coat.json`. The command follows each appearance that names the outfit and reads its built model. Each chain lists particle rows from its pinned root to a free end. Hair belongs to the appearance and is excluded from this garment list.

The development monitors show the latest drawn frame's step time in milliseconds and live chain count at the next simulation tick. A target can strip the extension if no component or other owned registration remains in use. A refusal stops the export.
