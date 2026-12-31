import { filmSlots } from '../../../src/shaders/physical/frame/slots.ts'
import { float, normalize, vec3, vec4 } from 'three/tsl'
import { evaluate, withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { rows, type Rows } from '../../../src/shaders/shared/records.ts'
import { pondVertex } from '../../../src/shaders/water/waves.ts'
import { probeLight } from '../../../src/shaders/physical/figures/figure.ts'
import { studioLobe } from '../../../src/shaders/physical/forward/scene.ts'
import { studioShade } from '../../../src/shaders/physical/lighting/brdf.ts'
import { heightFog } from '../../../src/shaders/physical/frame/frame.ts'
import { samples } from './modern-numbers.ts'

const film: Rows = (index) => (index === 5 ? vec4(0.18, 0.32, 0.24, 0.21) : vec4(0.45, 0, 0, 0))
export const numbers = (api: Api) =>
  withOwner(api, (owner) => {
    const draw = new Float32Array(80)
    draw.set([1, 0.32, 0.15, 0.08, 0.3, 2, 2, 0, -1, 0, -1, 0, 0, 0, 2, 1], 24)
    for (let i = 11; i < 20; i++) draw.set([0.04 * i, 0.02 * i, 0.03 * i], 4 * i)
    return evaluate(
      owner,
      'Modern waves and probes',
      samples,
      10,
      (given, input) => {
        const read = rows(input, 'draw')
        const test = given(0),
          axis = given(1).xyz
        const point = pondVertex(read, test.xy)
        const ambient = probeLight(read, axis)
        const normal = normalize(axis)
        const surface = { base: vec3(0.6, 0.4, 0.3), metal: test.z, rough: test.w, normal, point: vec3(0) }
        const colour = studioShade(read, surface, ambient, float(0))
        const fog = heightFog(filmSlots(film), colour, vec3(0, 1, 0), vec3(1, 1, 1))
        return [
          point.x,
          point.y,
          point.z,
          ambient.x,
          ambient.y,
          ambient.z,
          studioLobe(vec3(0, 0, 1), normal, test.w),
          fog.x,
          fog.y,
          fog.z,
        ]
      },
      { draw },
    )
  })
