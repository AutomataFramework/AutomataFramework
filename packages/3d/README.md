# @automataframework/3d

Pass `openStage3D()` to the game shell as its stage opener. The stage tries WebGPU first and falls back to WebGL2. Each game keeps its own camera, drawing queue and render targets.

The default `automataLook3D` uses a whole-pixel grid, one-pixel ink, five light levels and a **provisional** 56-colour palette. Set `"look3D": "plain"` in `automata.json` for continuous lighting at screen resolution under the graphics cap.

For a package look, list the package in dependencies, set `look3D` to its name and pass its export to `openStage3D({ looks: [myLook] })`. Supply a WGSL fragment named `fragment` and a GLSL fragment with `main`. The stage declares `colourTarget`, `depthTarget`, `ownerTarget` and `frame`. Read whole texels at the fragment position. The frame supplies integer `size`, `near`, `far` and up to 64 extra floats in `values` (16 four-component vectors).

Call these functions from the game's draw method.

```ts
import { camera3D, clear3D, drawBox3D, drawPlane3D } from '@automataframework/3d'

clear3D('#25344c')
camera3D({ position3D: { x: 0, y: 4, z: 10 }, target3D: { x: 0, y: 1, z: 0 } })
drawPlane3D({ position3D: { x: 0, y: 0, z: 0 }, scale3D: { x: 12, y: 1, z: 8 }, color: '#8cabc0' })
drawBox3D({ position3D: { x: 0, y: 0.5, z: 0 }, color: '#ff854c', owner: 2 })
```

The box and horizontal plane are one unit across. The capsule is one unit across and two tall. Shapes are centred on their position. Rotation uses a unit quaternion. Colours use six hexadecimal digits.

For tools, `stage.readTargets3D()` returns colour with lighting in alpha, depth from 0 to 1 and the owner number at each pixel, top row first. Reading back a frame can stall rendering. The `@automataframework/3d/scene` entry exposes the camera and matrix calculations in Node.
