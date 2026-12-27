import {
  rendererShared,
  rendererHost,
  gameTick,
  sceneLighting,
  secondsFromTicks,
  type SimulationView,
  type Module,
  type QualityLevel,
  type Renderer,
  type RendererKey,
  type View,
} from '@automataframework/core'
import type { Placed } from '../objects/resolve.ts'
import { type Drawn2D, placeOf } from '../renderer/position.ts'
import type { Occluder2D } from '../composition/types.ts'
import { tileShapes } from './geometry/tiles.ts'
import { changeLight } from './action.ts'
import { components2D } from './components.ts'
import { polygon, type Shape, type Placement } from './geometry/polygon.ts'
import { capacity } from './model/projection.ts'
import { select, type Source } from './rank.ts'
import type {
  GroundShadow2D,
  Light2D,
  LightModuleOptions2D,
  LightQuality2D,
  LightReport2D,
  TilemapOccluder2D,
} from './types.ts'
export { tilemapNotes2D } from './notes.ts'
export type {
  GroundShadow2D,
  Light2D,
  LightModuleOptions2D,
  LightQuality2D,
  LightReport2D,
  TilemapOccluder2D,
} from './types.ts'

/** Default per-frame limits for each quality level. */
export const lightQualityPresets2D: Readonly<Record<QualityLevel, LightQuality2D>> = {
  low: {
    maximumLights: 8,
    maximumShadowLights: 4,
    maximumSegments: 128,
    shadowMapWidth: 512,
    softSamples: 0,
    maximumPenumbra: 0,
    lightScale: 0.5,
    maximumGroundShadows: 32,
  },
  medium: {
    maximumLights: 16,
    maximumShadowLights: 8,
    maximumSegments: 256,
    shadowMapWidth: 1024,
    softSamples: 8,
    maximumPenumbra: 16,
    lightScale: 1,
    maximumGroundShadows: 64,
  },
  high: {
    maximumLights: 24,
    maximumShadowLights: 16,
    maximumSegments: 512,
    shadowMapWidth: 1024,
    softSamples: 12,
    maximumPenumbra: 24,
    lightScale: 1,
    maximumGroundShadows: 128,
  },
  ultra: {
    maximumLights: 32,
    maximumShadowLights: 24,
    maximumSegments: 1024,
    shadowMapWidth: 2048,
    softSamples: 16,
    maximumPenumbra: 32,
    lightScale: 1,
    maximumGroundShadows: 256,
  },
}

type Project = ReturnType<typeof import('./draw/open.ts').open>
type Frame = {
  gain?: (light: Light2D) => number
  lights: Source[]
  shapes: Shape[]
  tiles: ReturnType<typeof tileShapes>
  ground: import('./draw/frame.ts').Caster[]
  report: LightReport2D
  project?: Project
  look: boolean
}
function reset(frame: Frame) {
  frame.lights.length = frame.shapes.length = frame.ground.length = 0
}
const lookLevel = { setting: 'quality', reason: 'The look sets the quality level.' }
const lighting: RendererKey<Frame> = rendererShared<Frame>('light2D', {
  create: () => ({
    lights: [],
    shapes: [],
    tiles: tileShapes(),
    ground: [],
    look: false,
    report: { quality: 'medium', lights: 0, shadowLights: 0, segments: 0, instances: 0, groundShadows: 0, lowered: [] },
  }),
  shutdown(frame) {
    reset(frame)
    frame.project?.destroy()
  },
  stop(frame) {
    frame.project?.destroy()
  },
})

function position(frame: Frame, at: Omit<Placement, 'plane'>, name?: string) {
  const { area, plane, zoom, pixelArt } = frame.project!.place(name)
  return {
    x: (at.x - area.left) * zoom,
    y: (at.y - area.top) * zoom,
    rotation: at.rotation,
    scale: at.scale * zoom,
    plane,
    zoom,
    pixelArt,
  }
}

function add(frame: Frame, light: Light2D, at: ReturnType<typeof position>) {
  const source = { ...light, ...at, stageRadius: 'radius' in light ? light.radius : 0 }
  if (at.pixelArt) {
    // Project shadows and shade fragments from the same snapped pixel centre.
    source.x = Math.round(source.x) + 0.5
    source.y = Math.round(source.y) + 0.5
  }
  if ('radius' in source) {
    source.radius *= at.zoom
    source.height = (source.height ?? 32) * at.zoom
    if (source.softness) source.softness *= at.zoom
  }
  if (source.type === 'spot') source.direction += at.rotation
  frame.lights.push(source)
}

function collect(frame: Frame, item: Placed, index: number, card?: import('../composition/order.ts').Card) {
  const { light2D, occluder2D, groundShadow2D, tilemapOccluder2D } = item.components ?? {}
  if (tilemapOccluder2D) {
    const walls = tilemapOccluder2D as TilemapOccluder2D
    const map = frame.project!.map(walls.tilemap)
    const origin = { x: 0, y: 0, scale: 1, rotation: 0 }
    frame.shapes.push(...frame.tiles(item.id, walls, map, (plane) => position(frame, origin, plane)))
  }
  if (!light2D && !occluder2D && !groundShadow2D) return
  const at = position(frame, { ...item.position2D, rotation: item.rotation, scale: item.scale }, item.plane)
  if (light2D) add(frame, light2D as Light2D, at)
  if (occluder2D) frame.shapes.push(polygon(item.id, occluder2D as Occluder2D, at))
  if (groundShadow2D && card)
    frame.ground.push({ ...at, index, card, id: item.id, shadow: groundShadow2D as GroundShadow2D })
}

function finish(frame: Frame, view: View, options: LightModuleOptions2D, note: (message: string) => void) {
  const { quality } = frame.report
  const caps = { ...lightQualityPresets2D[quality], ...options.presets?.[quality] }
  caps.maximumLights = Math.min(caps.maximumLights, capacity)
  const selection = select(frame.lights, frame.shapes, frame.ground, view, caps, note)
  const { drawn, rows, segments, shadows, lowered } = selection
  const groups = Map.groupBy(shadows, (item) => item.plane + '/' + (item.shadow.order ?? 0))
  const slots = [...groups.values()].toSorted(
    ([a], [b]) => a!.plane - b!.plane || (a!.shadow.order ?? 0) - (b!.shadow.order ?? 0),
  )
  for (const extra of slots.splice(4))
    for (const item of extra) lowered.push({ setting: item.id, reason: 'ground shadow slots' })
  for (const light of drawn) light.gain = frame.gain?.(light) ?? 1
  if (frame.look) lowered.push(lookLevel)
  frame.report = {
    quality,
    lights: drawn.length,
    shadowLights: rows.length,
    segments,
    instances: rows.reduce((sum, row) => sum + row.pieces.length, 0),
    groundShadows: slots.reduce((count, items) => count + items.length, 0),
    lowered,
  }
  reset(frame)
  return { quality, caps, selection: { drawn, rows, lowered, slots } }
}

function prepare(simulation: SimulationView, renderer: Renderer) {
  const { motion, hitFlash } = rendererHost(renderer)
  const seconds = secondsFromTicks(gameTick(simulation) + renderer.tickProgress)
  const sequence = simulation.shared(sceneLighting).flicker
  const reduced = !hitFlash || motion === 2
  renderer.shared(lighting).gain = ({ id, flicker }) => {
    const gain = sequence[id]?.[reduced ? 'reduced' : 'normal'] ?? 1
    if (!flicker || reduced) return gain
    const phase = seconds * flicker.speed * 2 * Math.PI + (flicker.seed ?? 0)
    return gain * Math.max(0, 1 + flicker.amount * (motion ? 0.5 : 1) * Math.sin(phase))
  }
}

/** Register the lighting components and action alongside `module2D()`.
 * @param options - Starting quality and overrides for individual limits.
 */
export function lightModule2D(options: LightModuleOptions2D = {}): Module {
  return {
    name: 'light2D',
    needs: ['2d'],
    after: ['3d', 'editor2D'],
    offers: { components2D },
    build(engine) {
      engine
        .shared(lighting)
        .actions(changeLight)
        .systems({ onPrepare: [prepare] })
    },
    async openRenderer(renderer) {
      const { open } = await import('./draw/open.ts')
      const frame = renderer.shared(lighting)
      frame.look = renderer.plan.moduleNames.includes('3d')
      frame.report.quality = (frame.look ? renderer.quality : options.quality) ?? 'medium'
      frame.project = open(
        renderer,
        (item, index, card) => collect(frame, item, index, card),
        (view, note) => finish(frame, view, options, note),
      )
    },
  }
}

/** Select a level for standalone lighting. A look owns its own level.
 * @param renderer - Renderer of the game.
 * @param level - Preset to use from the next frame.
 */
export function setLightQuality2D(renderer: Renderer, level: QualityLevel): void {
  const frame = renderer.shared(lighting)
  frame.report = frame.look ? { ...frame.report, lowered: [lookLevel] } : { ...frame.report, quality: level }
}

/** Read the lighting counts and reductions for the last frame.
 * @param renderer - Renderer of the game.
 */
export function lightReport2D(renderer: Renderer): LightReport2D {
  return structuredClone(renderer.shared(lighting).report)
}

function locate(renderer: Renderer, thing: Drawn2D) {
  const at = placeOf(renderer, thing)
  return position(renderer.shared(lighting), { ...at, rotation: (at.rotation * 180) / Math.PI })
}

/** Place a light on the current plane for this frame.
 * @param renderer - Current frame renderer.
 * @param light - Source and its light settings.
 * @param thing - Point or entity that carries the light.
 */
export function drawLight2D(renderer: Renderer, light: Light2D, thing: Drawn2D): void {
  add(renderer.shared(lighting), light, locate(renderer, thing))
}

/** Block radial light on the current plane for this frame.
 * @param renderer - Current frame renderer.
 * @param occluder - Closed shape in local pixels.
 * @param thing - Point or entity that places the polygon.
 */
export function drawOccluder2D(renderer: Renderer, occluder: Occluder2D, thing: Drawn2D): void {
  const { shapes } = renderer.shared(lighting)
  shapes.push(polygon(String(shapes.length), occluder, locate(renderer, thing)))
}

/** Place a shadow after the floor and before the figure for this frame.
 * @param renderer - Current frame renderer.
 * @param picture - Sprite picture id.
 * @param thing - Point or entity that places the picture.
 * @param shadow - Projection and contact settings.
 */
export function drawGroundShadow2D(
  renderer: Renderer,
  picture: string,
  thing: Drawn2D,
  shadow: GroundShadow2D = {},
): void {
  const frame = renderer.shared(lighting)
  const at = locate(renderer, thing)
  frame.ground.push({ ...at, ...frame.project!.hand(picture, at), id: String(frame.ground.length), shadow })
}
