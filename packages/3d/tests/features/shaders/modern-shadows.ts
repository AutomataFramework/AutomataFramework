import { lightLimit } from '../../../src/shaders/physical/forward/surface.ts'
import { lightLength, contactStart } from '../../../src/shaders/physical/frame/layout.ts'
import { Fn, float, int, screenCoordinate, vec3, vec4 } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { withOwner, drawScreen, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { contact } from '../../../src/shaders/physical/lighting/light.ts'
import { shadowInputs, shadowData, sunlight, localShadow } from '../../../src/shaders/physical/shadow/filter.ts'
import { depthPicture } from './modern-fixture.ts'

const filters: ShaderSource = {
  name: 'Modern lighting fixture',
  features: [],
  parameters: lightLimit,
  inputs: shadowInputs,
  build: ({ input }) => ({
    colour: Fn(() => {
      const data = shadowData(input)
      const index = screenCoordinate.x.floor()
      const radius = index.mul(0.25).add(0.69)
      const point = vec3(radius, 0, 0)
      const normal = vec3(0, 1, 0)
      const slot = int(index).sub(1)
      const shadow = localShadow(data, vec3(0, 0, 1), normal, slot)
      const pool = contact(data.lights, contactStart(4), vec3(index.mul(0.2), index.mul(0.006), 0.1), normal)
      return vec4(sunlight(data, point, normal), shadow, pool, float(1))
    })(),
  }),
}
export const shadows = (api: Api) =>
  withOwner(api, async (owner) => {
    const lights = new Float32Array(lightLength(4) * 4)
    lights.set([0, 1, 0, 0, 1, 1, 1, 0, 1, 2, 0, 0, 2, 16, 2, 0])
    // The two projections hit different layers at the same reference depth.
    for (const start of [16, 32]) lights.set([0, 0, 0.5, 1], start + 12)
    lights.set([0, 0, 0, 1, 0.6, 1.2], contactStart(4) * 4)
    const values = Array.from({ length: 16 * 48 }, (_, index) => {
      const row = Math.floor(index / 16)
      if (row < 16) return 0.2
      if (row < 32) return 0.8
      return row >= 34 && row < 36 ? 1 : 0.2
    })
    const depth = depthPicture(owner, values, { width: 16, height: 48 })
    return [...(await drawScreen(owner, filters, { width: 4, height: 1 }, { inputs: { lights, shadows: depth } }))]
  })
