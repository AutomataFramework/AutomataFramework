import { vec3, vec4 } from 'three/tsl'
import { rainVertex } from '../geometry/rain.ts'
import { rows } from '../shared/records.ts'
import { filmInput, frame } from '../physical/frame/frame.ts'
import { lightLength } from '../physical/frame/layout.ts'
import { lightLimit } from '../shared/lamps.ts'
import { link } from './family.ts'
import { buildPhysicalMesh } from '../physical/figures/figure.ts'
import { buildPhysicalSplat } from '../physical/figures/splat.ts'
import { buildPhysicalSprite } from '../physical/figures/sprite.ts'
import { buildPhysicalScene, buildPhysicalPond } from '../physical/forward/scene.ts'

// The separate decal program has no lamp parameter. Physical scene draws already
// handle decals in the ordinary scene program with the tier's complete light list.
const lights = Number(lightLimit[0]!.default)
link('PHYSICAL', {
  decal: {
    features: buildPhysicalScene.features,
    get inputs() {
      return buildPhysicalScene.inputs.map((input) =>
        input.name === 'lights' ? { ...input, length: lightLength(lights) } : input,
      )
    },
    build(context) {
      return buildPhysicalScene.build({ ...context, choice: { ...context.choice, parameters: { lights } } })
    },
  },
  rain: {
    features: ['HDR'],
    inputs: [filmInput, { name: 'draw', type: 'vec4', length: 32 }],
    build({ choice, input }) {
      const film = frame(input)
      const { position, opacity } = rainVertex(rows(input, 'draw'), vec4(film.eye, film.time))
      const colour = vec3(0.63, 0.82, 1)
      return { position, colour: vec4(choice.features.includes('HDR') ? colour.mul(colour) : colour, opacity) }
    },
  },
  mesh: buildPhysicalMesh,
  splat: buildPhysicalSplat,
  sprite: buildPhysicalSprite,
  scene: buildPhysicalScene,
  pond: buildPhysicalPond,
})
export { mesh, splat, sprite, scene, pond } from './family.ts'
