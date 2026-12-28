import { Fn, Loop, dot, float, ivec2, mix, screenCoordinate, screenUV, textureLoad, vec2, vec3, vec4 } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { unpackOwnerNode } from '@automataframework/core/render'
import defaults from './defaults.json' with { type: 'json' }
import { viewFilm, filmInput, imageAt, sizeOf } from '../shared/screen.ts'
import { parallelBack, worldPosition } from '../shared/view-position.ts'
import type { Pair, Triple } from '../shared/records.ts'
import { depthNormal } from './occlusion.ts'

const { share, length, creaseDegrees, seamStrength, inkColour } = defaults.outline
const channel = (start: number) => Number.parseInt(inkColour.slice(start, start + 2), 16) / 255

export function outline(input: Parameters<typeof viewFilm>[0], colour: Triple, seams: boolean) {
  const film = viewFilm(input)
  const owners = imageAt(input, 'owners'),
    depth = imageAt(input, 'depth')
  const size = sizeOf(depth).toVar()
  const back = parallelBack(film.projection).toVar()
  function sample(pixel: Pair) {
    const centre = pixel.add(0.5).div(size)
    const label = textureLoad(owners, ivec2(pixel)).toVar()
    const point = worldPosition(film, centre, textureLoad(depth, ivec2(pixel)).r).toVar()
    const distance = dot(film.eye.sub(point), back)
    const normal = seams ? depthNormal({ film, depth, size, centre, point }, true).toVar() : undefined
    return { id: unpackOwnerNode(label), region: label.b, distance, normal }
  }
  const pixel = screenUV.mul(size).floor().toVar()
  const margin = (p: Pair) => {
    const room = p.min(size.sub(1).sub(p))
    return room.x.min(room.y)
  }
  const here = sample(pixel)
  const limit = here.distance.mul(share).max(length)
  const ink = float(0).toVar()
  Loop(4, ({ i }) => {
    const axis = i.lessThan(2).select(vec2(1, 0), vec2(0, 1))
    const offset = axis.mul(float(i.mod(2)).mul(2).sub(1))
    const neighbour = pixel.add(offset)
    const there = sample(neighbour.clamp(vec2(0), size.sub(1)))
    const same = here.id.equal(there.id)
    const end = same.not().and(there.distance.sub(here.distance).greaterThan(limit))
    ink.assign(ink.max(end.select(1, 0)))
    if (here.normal && there.normal) {
      // Assign each pair to its nearer pixel, breaking coplanar ties in scan order.
      const delta = there.distance.sub(here.distance)
      const nearer = delta.greaterThan(0).or(delta.equal(0).and(i.mod(2).equal(1)))
      const crease = here.region
        .equal(0)
        .and(there.region.equal(0))
        .and(margin(pixel).min(margin(neighbour)).greaterThanEqual(2))
        .and(dot(here.normal, there.normal).lessThan(Math.cos((creaseDegrees * Math.PI) / 180)))
      const seam = same
        .and(here.id.notEqual(0))
        .and(nearer)
        .and(margin(neighbour).greaterThanEqual(0))
        .and(crease.or(here.region.notEqual(there.region)))
      ink.assign(ink.max(seam.select(seamStrength, 0)))
    }
  })
  return mix(colour, vec3(channel(1), channel(3), channel(5)), ink)
}

export const edgeInputs = [
  { name: 'owners', type: 'texture', feature: 'EDGES' },
  { ...filmInput, feature: 'EDGES' },
] as const

export const screenFinish: ShaderSource = {
  name: 'screen finish',
  features: ['OCCLUSION', 'EDGES', 'SEAMS'],
  parameters: [],
  inputs: [
    { name: 'image', type: 'texture' },
    { name: 'depth', type: 'depth' },
    { name: 'occlusion', type: 'texture', feature: 'OCCLUSION' },
    ...edgeInputs,
  ],
  build: ({ input, choice: { features } }) => ({
    colour: Fn(() => {
      const pixel = ivec2(screenCoordinate.xy)
      const original = textureLoad(imageAt(input), pixel)
      let colour = original.rgb
      if (features.includes('OCCLUSION')) {
        const red = imageAt(input, 'occlusion').sample(screenUV).level(float(0)).r
        const factor = textureLoad(imageAt(input, 'depth'), pixel)
          .r.lessThan(1)
          .select(mix(1, red, 0.6), 1)
        colour = colour.mul(factor)
      }
      if (features.includes('EDGES')) colour = outline(input, colour, features.includes('SEAMS'))
      return vec4(colour, original.a)
    })(),
  }),
}
