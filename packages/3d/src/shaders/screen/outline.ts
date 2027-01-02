import { sunShare } from './sun.ts'
import { Fn, Loop, dot, float, ivec2, mix, screenCoordinate, screenUV, textureLoad, vec2, vec3, vec4 } from 'three/tsl'
import type { ShaderSource, ShaderContext } from '@automataframework/core/render'
import { unpackOwnerNode } from '@automataframework/core/render'
import defaults from './defaults.json' with { type: 'json' }
import { viewFilm, filmInput, imageAt, sizeOf } from '../shared/screen.ts'
import { parallelBack, worldPosition } from '../shared/view-position.ts'
import type { Pair, Triple } from '../shared/records.ts'
import { depthNormal, activeGrid, gridInput } from './occlusion.ts'

const { share, length, creaseDegrees, seamStrength, inkColour } = defaults.outline
export function outline(
  input: Parameters<typeof viewFilm>[0],
  colour: Triple,
  choice: ShaderContext['choice'],
  grid?: Pair,
) {
  const seams = choice.features.includes('SEAMS')
  const { ink: rgb, depthShare = share, depthFloor = length } = choice.parameters
  const packed = Number(rgb ?? Number.parseInt(inkColour.slice(1), 16))
  const channel = (shift: number) => ((packed >> shift) & 255) / 255
  const film = viewFilm(input)
  const owners = imageAt(input, 'owners'),
    depth = imageAt(input, 'depth')
  const size = grid ?? sizeOf(depth).toVar()
  const back = parallelBack(film.projection).toVar()
  function sample(pixel: Pair) {
    const centre = pixel.add(0.5).div(size)
    const label = textureLoad(owners, ivec2(pixel)).toVar()
    const point = worldPosition(film, centre, textureLoad(depth, ivec2(pixel)).r).toVar()
    const distance = dot(film.eye.sub(point), back)
    const normal = seams ? depthNormal({ film, depth, size, centre, point }, true).toVar() : undefined
    return { id: unpackOwnerNode(label), region: label.b, distance, normal }
  }
  const pixel = (grid ? screenCoordinate.xy : screenUV.mul(size)).floor().toVar()
  const margin = (p: Pair) => {
    const room = p.min(size.sub(1).sub(p))
    return room.x.min(room.y)
  }
  const here = sample(pixel)
  const limit = here.distance.mul(Number(depthShare)).max(Number(depthFloor))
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
  return mix(colour, vec3(channel(16), channel(8), channel(0)), ink)
}

export const edgeInputs = [
  { name: 'owners', type: 'texture', feature: 'EDGES' },
  { ...filmInput, feature: 'EDGES' },
] as const

export const screenFinish: ShaderSource = {
  name: 'screen finish',
  features: ['OCCLUSION', 'EDGES', 'SEAMS', 'CAPSULES'],
  parameters: [],
  inputs: [
    { name: 'image', type: 'texture' },
    { name: 'depth', type: 'depth' },
    { name: 'occlusion', type: 'texture', feature: 'OCCLUSION' },
    { name: 'normal', type: 'texture', feature: 'CAPSULES' },
    ...edgeInputs,
  ],
  build: (context) => finish(context, context.choice.features),
}

export function makeRetroFinish(features: string[]): ShaderSource {
  return {
    name: 'retro finish',
    features: ['LINE_DISTANCE'],
    parameters: [],
    inputs: [
      gridInput,
      { name: 'image', type: 'texture' },
      ...(features.includes('OCCLUSION') ? [{ name: 'occlusion', type: 'texture' } as const] : []),
      { name: 'depth', type: 'depth' },
      ...(features.includes('CAPSULES') ? [{ name: 'normal', type: 'texture' } as const] : []),
      ...(features.includes('EDGES') ? [{ name: 'owners', type: 'texture' } as const, filmInput] : []),
    ],
    build: (context) => finish(context, features),
  }
}
export const retroFinish: ShaderSource = makeRetroFinish(['OCCLUSION'])

function finish(context: ShaderContext, features: readonly string[]) {
  const { input } = context
  return {
    colour: Fn(() => {
      const grid = activeGrid(context, 'depth')
      const pixel = ivec2(screenCoordinate.xy)
      const original = textureLoad(imageAt(input), pixel)
      let colour = original.rgb
      if (features.includes('OCCLUSION')) {
        const occlusion = imageAt(input, 'occlusion')
        const depth = imageAt(input, 'depth')
        const size = grid?.depth ?? sizeOf(depth)
        const extent = grid?.occlusion ?? sizeOf(occlusion)
        const point = screenCoordinate.xy.div(size).mul(extent).clamp(vec2(0.5), extent.sub(0.5))
        const centre = point.floor().add(0.5)
        const here = textureLoad(depth, pixel).r
        // Keep half-resolution occlusion from bleeding across foreground silhouettes.
        const step = point.sub(centre).sign()
        const neighbour = (axis: Pair) => {
          const at = screenCoordinate.xy.add(axis.mul(step)).clamp(vec2(0.5), size.sub(0.5))
          return textureLoad(depth, ivec2(at)).r
        }
        const adjacent = vec2(neighbour(vec2(1, 0)), neighbour(vec2(0, 1)))
        const edge = adjacent.sub(here).greaterThan(here.oneMinus().mul(0.05))
        const uv = vec2(edge.x.select(centre.x, point.x), edge.y.select(centre.y, point.y)).div(sizeOf(occlusion))
        const sample = occlusion.sample(uv).level(float(0))
        const red = sample.r
        if (features.includes('CAPSULES')) {
          const surface = textureLoad(imageAt(input, 'normal'), pixel)
          const loss = sunShare(surface).mul(surface.w.greaterThan(0).select(sample.g.oneMinus(), 0))
          colour = colour.mul(loss.oneMinus())
        }
        const factor = here.lessThan(1).select(mix(1, red, 0.6), 1)
        colour = colour.mul(factor)
      }
      if (features.includes('EDGES')) colour = outline(input, colour, { ...context.choice, features }, grid?.depth)
      return vec4(colour, original.a)
    })(),
  }
}
