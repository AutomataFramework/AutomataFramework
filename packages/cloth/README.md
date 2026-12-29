# Cloth and secondary motion

Install `@automataframework/cloth` and list it in the game's `extensions` array. The extension moves hair, hems and `springBone` animation chains during drawing. The simulation never reads back the offsets. A game that assembles modules by hand can supply wind instead.

```ts
import { cloth } from '@automataframework/cloth'

const motion = cloth({ wind: (tick) => 12 * Math.sin(tick * 0.07) })
// Include motion in the game's modules alongside module3D.
```

Use a stable owner for each copy when passing matrices to `drawFigure`. Call `motion.reset()` after a cut. The solver advances up to eight missed ticks. It resets after a larger gap or a backwards seek. The player's reduced motion preference and turning off `cloth:motion` both increase stiffness and damping while retaining wind and gravity.

## Collisions

Give an object a `clothCollider` trait. Shapes use metres in the object's local pose. Without a pose, the coordinates are in drawing space. A capsule runs from `offset3D` to `tail3D`. A plane faces along `normal3D`.

```ts
import { clothCollider } from '@automataframework/cloth'
import { attachTo } from '@automataframework/3d/scene'

const guard = simulation.spawn(clothCollider({ shape: 'ball', radius: 0.08 }))
attachTo(simulation, guard, actor, 'shoulder')
```

The socket must exist on the figure. To limit collisions to one drawn copy, pass drawing-space shapes in the `colliders` option of `drawFigure`.

## Inspect a garment

Choose **List spring chains** on an `outfit3D` file or run `automata cloth-chains --key content/coat.json`. The command follows each appearance that names the outfit and reads its built model. Each chain lists particle rows from its pinned root to a free end. Hair belongs to the appearance and is excluded from this garment list.

The development monitors show the latest drawn frame's step time in milliseconds and live chain count at the next simulation tick. A target can strip the extension if no component or other owned registration remains in use. A refusal stops the export. The sheet names in the manifest reserve a later compute pass.
