import type { Vector2D, View } from '@automataframework/core'
import { distance, reaches } from './geometry/view.ts'
import { blockers, type Shape } from './geometry/polygon.ts'
import { clip } from './model/projection.ts'
import type { LightQuality2D } from './types.ts'

import type { Source, StageLook } from './model/sources.ts'
export type { Source } from './model/sources.ts'
type Ground = Vector2D & { id: string }
type Radial = Extract<Source, { radius: number }>

function byId(left: Ground | Shape, right: Ground | Shape) {
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0
}
function strength(light: Source) {
  return 'radius' in light ? (light.intensity ?? 1) * (light.stageRadius ?? light.radius) ** 2 : Infinity
}
export function rank(lights: readonly Source[], view: View) {
  const visible = new Set(lights.filter((light) => reaches(light, view)))
  return lights.toSorted(
    (a, b) => Number(visible.has(b)) - Number(visible.has(a)) || strength(b) - strength(a) || byId(a, b),
  )
}

function touched(light: Radial, face: number) {
  if (light.type === 'point') return true
  const turn = Math.abs(((((light.direction - face * 90) % 360) + 540) % 360) - 180)
  return turn <= 45 + light.outerAngle / 2
}

function candidate(shape: Shape, lamps: Radial[], note?: (message: string) => void) {
  const rows = lamps.map((light) => blockers(shape, light, note))
  const count = new Set(rows.flatMap((row) => [...row.keys()])).size
  const nearest = Math.min(
    ...lamps.map((light) => (light.plane === shape.plane ? distance(light, shape.bounds) : Infinity)),
  )
  return { shape, rows, count, nearest }
}

function project(lamps: Radial[], candidates: ReturnType<typeof candidate>[], width: number) {
  return lamps.map((light, row) => {
    const edges = candidates.flatMap((item) => Array.from(item.rows[row]!.values()))
    const pieces = edges.flatMap((edge) => {
      const result = []
      for (let face = 0; face < 4; face++) {
        if (!touched(light, face)) continue
        const piece = clip(edge, face, width)
        if (piece) result.push(piece)
      }
      return result
    })
    return { light, pieces }
  })
}

const cut =
  (reason: string) =>
  ({ id }: { id: string }) => ({ setting: id, reason })

export function select<Caster extends Ground>(
  lights: Source[],
  shapes: Shape[],
  ground: Caster[],
  view: View,
  caps: LightQuality2D,
  note?: (message: string) => void,
  look?: StageLook,
) {
  const lowered: { setting: string; reason: string }[] = []
  const eligible = look
    ? lights.filter((light) => {
        if (light.type === 'ambient') return false
        if (light.type === 'sun') return true
        if (look.lighting === 'physical' && light.type === 'spot') {
          lowered.push(cut('Modern does not draw spot lights.')(light))
          return false
        }
        if (look.lighting === 'plain') {
          lowered.push(cut('This look draws the stage unlit.')(light))
          return false
        }
        return true
      })
    : lights
  const ranked = rank(eligible, view)
  const globalCount = ranked.filter((light) => !('radius' in light)).length
  const drawn = ranked.slice(0, globalCount + caps.maximumLights)
  lowered.push(...ranked.slice(drawn.length).map(cut('maximumLights')))
  if (look) {
    lowered.push(...drawn.splice(globalCount + Math.max(0, look.available)).map(cut('passes.lights')))
    // The ground projector and the look must agree on ignored falloff and band settings.
    for (const [index, light] of drawn.entries()) {
      if (!('radius' in light) || !(light.bands || light.falloff)) continue
      const { bands: _bands, falloff: _falloff, ...smooth } = light
      drawn[index] = smooth
    }
  }
  const casters = drawn.filter((light): light is Radial => 'radius' in light && light.castsShadow !== false)
  if (look && look.lighting !== 'physical' && look.lighting !== 'retro')
    lowered.push(...casters.splice(0).map(cut('This look has no radial shadows.')))
  const lamps = casters.slice(0, caps.maximumShadowLights)
  const candidates = shapes
    .map((shape) => candidate(shape, lamps, note))
    .filter((item) => item.count)
    .toSorted((a, b) => a.nearest - b.nearest || byId(a.shape, b.shape) || a.shape.block - b.shape.block)
  let segments = 0
  const stop = candidates.findIndex(({ count }) => {
    if (segments + count > caps.maximumSegments) return true
    segments += count
    return false
  })
  const dropped = stop < 0 ? [] : candidates.splice(stop)
  const rows = project(lamps, candidates, caps.shadowMapWidth / 4)
  if (look) lowered.push(...lamps.filter((light) => light.radius > caps.shadowMapWidth / 8).map(cut('shadowMapWidth')))
  const x = (view.left + view.right) / 2,
    y = (view.top + view.bottom) / 2
  const centre = (item: Ground) => (item.x - x) ** 2 + (item.y - y) ** 2
  const shadows = ground.toSorted((a, b) => centre(a) - centre(b) || byId(a, b))
  lowered.push(
    ...casters.slice(lamps.length).map(cut('maximumShadowLights')),
    ...(caps.softSamples >= 2 && caps.maximumPenumbra >= 1
      ? []
      : lamps.filter((light) => light.softness).map(cut('softSamples'))),
    ...dropped.map(({ shape }) => ({
      setting: shape.forLight ? shape.id + '[' + shape.block + ']' : shape.id,
      reason: 'maximumSegments',
    })),
    ...shadows.splice(caps.maximumGroundShadows).map(cut('maximumGroundShadows')),
  )
  return { drawn, rows, segments, shadows, lowered }
}
