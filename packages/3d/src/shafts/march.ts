import { Fn, Loop, dot, float, ivec2, screenCoordinate, screenUV, textureLoad, vec2, vec4 } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { cellNoise } from '../shaders/shared/hash.ts'
import { filmInput, imageAt, onScreen, sizeOf } from '../shaders/shared/screen.ts'
import { parallelEye, worldPosition } from '../shaders/shared/view-position.ts'
import { shadowData, type SunFilter } from '../shaders/shared/shadows/filter.ts'
import { lightRows } from '../shaders/shared/shadows/layout.ts'
import { sunVisibility } from '../shaders/shared/shadows/visibility.ts'
import { frame } from '../shaders/screen/slots.ts'

// The jittered march integrates visibility. Use one depth tap per cascade, without surface PCF.
const nearest: SunFilter = (atlas, size, origin, uv, reference) => {
  const pixel = uv.mul(size).clamp(0, size.sub(1)).add(origin)
  return textureLoad(atlas, ivec2(pixel)).r.greaterThanEqual(reference).select(1, 0)
}

export const lightShafts: ShaderSource = {
  name: 'light-shafts',
  features: ['ORTHOGRAPHIC', 'SUN_MAP'],
  parameters: [{ name: 'steps', type: 'u32', default: 16 }],
  inputs: [
    filmInput,
    { name: 'lights', type: 'vec4', length: lightRows.points.index },
    { name: 'shadows', type: 'depth' },
    { name: 'depth', type: 'depth' },
  ],
  build({ input, choice }) {
    const parallel = choice.features.includes('ORTHOGRAPHIC')
    const data = shadowData(input, parallel, choice.features)
    data.sunFilter = nearest
    const film = frame(input)
    const depth = imageAt(input, 'depth')
    const steps = Number(choice.parameters.steps)
    return {
      colour: Fn(() => {
        const sun = data.lights.sunDirection
        const projected = film.projection.mul(vec4(sun, 0)).toVar()
        const axis = projected.xy.mul(vec2(0.5, -0.5))
        const delta = parallel ? axis : axis.div(projected.w.max(0.001)).add(0.5).sub(screenUV)
        const span = delta.div(delta.length().max(1)).mul(0.42).toVar()
        const size = sizeOf(depth)
        const index = screenCoordinate.y.floor().mul(size.x).add(screenCoordinate.x.floor())
        const offset = cellNoise(index, film.time.mul(60).floor()).toVar()
        const centre = worldPosition(film, screenUV, float(0.5))
        const eye = parallel ? parallelEye(film, centre) : film.eye
        const direction = centre.sub(eye).toVar()
        const facing = dot(direction.div(direction.length().max(0.0001)), sun).max(0)
        const sum = float(0).toVar()
        Loop(steps, ({ i }) => {
          const share = float(i).add(offset).div(steps)
          const uv = screenUV.add(span.mul(share)).toVar()
          const pixel = ivec2(uv.mul(size).clamp(0, size.sub(1)))
          const surface = worldPosition(film, uv, textureLoad(depth, pixel).r)
          const start = parallel ? parallelEye(film, surface) : eye
          const ray = surface.sub(start).toVar()
          const length = ray.length().toVar()
          const distance = length.min(12)
          const point = start.add(ray.div(length.max(0.0001)).mul(distance).mul(share.oneMinus())).toVar()
          const lit = sunVisibility(data, point, sun)
          sum.addAssign(onScreen(uv).select(lit.mul(distance).mul(share.oneMinus()), 0))
        })
        const intensity = sum.mul(facing.mul(facing)).mul(0.035 / steps)
        return vec4(data.lights.sunRadiance.min(2).mul(intensity), 0)
      })(),
    }
  },
}
