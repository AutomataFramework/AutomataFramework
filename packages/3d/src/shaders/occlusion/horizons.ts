import { reflectionNormal } from '../screen/sun.ts'
import { activeGrid, depthNormal, contactShadow, gridInput } from '../screen/occlusion.ts'
import { parallelEye, worldPosition } from '../shared/view-position.ts'
import {
  Fn,
  If,
  Loop,
  acos,
  cos,
  cross,
  distance,
  dot,
  exp,
  float,
  int,
  ivec2,
  length,
  mix,
  normalize,
  screenCoordinate,
  screenUV,
  sin,
  smoothstep,
  textureLoad,
  vec2,
  vec4,
} from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import type { Pair, Scalar, Triple } from '../shared/records.ts'
import { frame, type Film } from '../screen/slots.ts'
import { filmInput, imageAt, pictures, pixelAt, sizeOf } from '../shared/screen.ts'

type Plane = {
  film: Film
  depth: TextureNode
  size: Pair
  centre: Pair
  point: Triple
  view: Triple
  radius: Scalar
  pixel: Pair
}

function horizon(plane: Plane, dir: Pair, side: Scalar) {
  const { film, depth, size, centre, point, view, radius } = plane
  const highest = float(-1).toVar()
  Loop({ start: int(1), end: int(5) }, ({ i: tap }) => {
    const fraction = float(tap.mul(tap)).div(16)
    const uv = centre.add(dir.mul(side.mul(fraction).mul(radius)))
    If(uv.x.min(uv.y).greaterThan(0).and(uv.x.max(uv.y).lessThan(1)), () => {
      const pixel = ivec2(uv.mul(size))
      const position = worldPosition(film, vec2(pixel).add(0.5).div(size), textureLoad(depth, pixel).r)
      const delta = position.sub(point)
      const range = length(delta)
      const rise = dot(delta, view)
      If(range.greaterThan(0.002).and(rise.abs().lessThan(0.68)), () => {
        const fade = smoothstep(0.16, 0.68, range).max(smoothstep(0.42, 1.1, fraction))
        highest.assign(highest.max(mix(rise.div(range), -1, fade)))
      })
    })
  })
  return acos(highest.clamp(-1, 1))
}
function integrate(plane: Plane, z: Scalar, normal: Triple) {
  const { film, centre, view, point, size } = plane
  const visibility = float(0).toVar()
  const rotation = dot(plane.pixel.floor(), vec2(0.75487767, 0.56984029)).fract()
  Loop(3, ({ i }) => {
    const angle = float(i).add(rotation).mul(1.04719755)
    const dir = vec2(cos(angle), sin(angle)).div(size).toVar()
    const axis = normalize(cross(view, worldPosition(film, centre.add(dir), z).sub(point)))
    const tangent = cross(axis, view)
    const projected = normal.sub(axis.mul(dot(axis, normal)))
    const magnitude = length(projected).max(0.0001)
    const cosine = dot(projected, view).div(magnitude).clamp(-1, 1)
    const tilt = dot(projected, tangent).sign().mul(acos(cosine))
    for (const side of [-1, 1]) {
      const h = horizon(plane, dir, float(side)).min(tilt.mul(side).add(1.570796)).mul(side)
      visibility.addAssign(magnitude.mul(cosine.add(h.mul(2).mul(sin(tilt))).sub(cos(h.mul(2).sub(tilt)))).mul(0.25))
    }
  })
  return visibility.div(3).clamp(0, 1)
}
export const physicalOcclusion: ShaderSource = {
  name: 'modern ambient occlusion',
  features: ['ORTHOGRAPHIC', 'NORMALS', 'CONTACT', 'CONTACT_ONLY', 'LINE_DISTANCE', 'REFLECTIVE'],
  parameters: [{ name: 'steps', type: 'u32', default: 0 }],
  inputs: [
    filmInput,
    gridInput,
    { name: 'normals', type: 'texture', feature: 'NORMALS' },
    { name: 'sun', type: 'vec4', feature: 'CONTACT' },
    { name: 'depth', type: 'depth' },
  ],
  build: (
    context: Parameters<ShaderSource['build']>[0] & {
      capsuleVisibility?: (point: Triple, coord: Node<'ivec2'>) => Scalar
    },
  ) => ({
    colour: Fn(() => {
      const { input, choice } = context
      const grid = activeGrid(context, 'occlusion')
      const film = frame(input),
        depth = imageAt(input, 'depth'),
        size = grid?.depth ?? sizeOf(depth)
      const pixel = grid ? screenCoordinate.xy.min(grid.occlusion.sub(0.5)) : screenCoordinate.xy
      const uv = grid ? pixel.div(grid.occlusion) : screenUV
      const coord = ivec2(uv.mul(size))
      const z = textureLoad(depth, coord).r
      const centre = vec2(coord).add(0.5).div(size)
      const point = worldPosition(film, centre, z)
      const surface = choice.features.includes('NORMALS') ? textureLoad(imageAt(input, 'normals'), coord) : undefined
      const steps = choice.features.includes('CONTACT') ? Number(choice.parameters.steps) : 0
      const parallel = choice.features.includes('ORTHOGRAPHIC')
      const eye = parallel ? parallelEye(film, point) : undefined
      const view = normalize((eye ?? film.eye).sub(point))
      const range = distance(eye ?? film.eye, point)
      const span = parallel ? distance(worldPosition(film, vec2(0, 0), z), worldPosition(film, vec2(0, 1), z)) : range
      const radius = size.y.mul(0.32).div(span).clamp(4, 64)
      const result = vec4(1, 1, 0, 1).toVar()
      const plane = { film, depth, size, centre, point, view, radius, pixel }
      If(z.lessThan(1), () => {
        result.z.assign(range)
        if (steps) result.y.assign(contactShadow(plane, (input('sun') as Node<'vec4'>).xyz, steps))
        if (context.capsuleVisibility) result.y.assign(result.y.min(context.capsuleVisibility(point, coord)))
        if (choice.features.includes('CONTACT_ONLY')) return
        if (!surface) result.x.assign(integrate(plane, z, depthNormal(plane, grid ? vec2(coord) : undefined)))
        else
          If(surface.w.notEqual(0), () => {
            const channels = choice.features.includes('REFLECTIVE')
              ? reflectionNormal(surface, !!steps || !!context.capsuleVisibility)
              : steps || context.capsuleVisibility
                ? surface.xyz.mod(256).div(255)
                : surface.xyz
            result.x.assign(integrate(plane, z, normalize(channels.mul(2).sub(1))))
          })
      })
      return result
    })(),
  }),
}
export const physicalBlur: ShaderSource = {
  name: 'modern blur',
  features: ['VERTICAL'],
  parameters: [],
  inputs: pictures('image'),
  build: ({ input, choice }) => ({
    colour: Fn(() => {
      const image = imageAt(input),
        centre = pixelAt(image)
      const sum = float(0).toVar(),
        mass = float(0).toVar()
      Loop(7, ({ i }) => {
        const offset = i.sub(3)
        const axis = choice.features.includes('VERTICAL') ? ivec2(0, offset) : ivec2(offset, 0)
        const pixel = ivec2(screenCoordinate.xy.floor().add(vec2(axis)).clamp(vec2(0), sizeOf(image).sub(1)))
        const sample = textureLoad(image, pixel)
        const delta = sample.z.sub(centre.z).abs()
        const weight = delta.lessThan(0.68).select(exp(float(offset.mul(offset)).mul(-0.24).sub(delta.mul(18))), 0)
        sum.addAssign(weight.mul(sample.x))
        mass.addAssign(weight)
      })
      return vec4(sum.div(mass), centre.y, centre.z, 1)
    })(),
  }),
}
