import { spriteCommand, type SpritePicture, type SpriteCommand } from '../sprites/sprite.ts'
import type { Sprite } from '../scene/sprite-entity.ts'
import { decompose3D } from '../rig/rig.ts'
import type { QuadOptions, Renderer, Shading, SimulationHost, Vector3D } from '@automataframework/core'
import { motionLevel, rendererHost, rendererShared } from '@automataframework/core'
import { type Shot, defaultShot3D } from '../cameras/camera.ts'
import type { Batch, FigureBatch } from './list.ts'
import type { PreparedModel3D } from './load/load.ts'
import type { ResolvedScene } from '../scene/resolve.ts'
import type { Matrix4 } from '../geometry/matrix.ts'
import type { Placement, SceneLight3D, LightSlot3D } from '../surfaces/surfaces.ts'
import { cameraAt, contactAt, placementAt, sunlightAt, worldAt } from '../motion/motion.ts'
import type { shapes } from './load/shapes.ts'
type DrawnRig = {
  photo?: import('../cameras/photo/photo.ts').PhotoSettings
  saved: Shot
  shot: Shot
  fades: Readonly<Record<string, number>>
}
type FigureDraw = {
  root: Placement['position3D']
  parts: Batch['geometry'][]
  data: Pick<FigureBatch, 'figure' | 'joints' | 'layerMask' | 'tag'>
}
type Shape =
  | { boxes(batch: Batch, projection: Matrix4): void }
  | keyof typeof shapes
  | { parts: Batch['geometry'][] }
  | FigureDraw
  | SpriteCommand
  | { asset: string; world?: Matrix4; surface?: PreparedModel3D['preferred'] | undefined }
export const sunlight = { sunDirection3D: { x: 0.42, y: 0.82, z: 0.38 }, ambient: 0.38 }
/** Describes a contact shadow's location, extent and strength. */
export type ContactPool = { position3D: Vector3D; radius: number; strength: number; aspect?: number }
export function frameCommands3D(own: SimulationHost) {
  return {
    own,
    shading: new Set<Shading>(),
    sprites: [] as QuadOptions[],
    anonymous: new Map<string, () => void>(),
    warned: new Set<string>(),
    contactPools: [] as ContactPool[],
    quality: 3 as 1 | 2 | 3,
    slot: undefined as LightSlot3D | undefined,
    rig: undefined as DrawnRig | undefined,
    shot: defaultShot3D,
    light: sunlight,
    background: '#000000',
    sortingLayers: [] as readonly string[],
    count: 0,
    pool: [] as { shape: Shape; placement: Placement }[],
  }
}
export const commands3D = rendererShared('commands3D', {
  create: (renderer) => frameCommands3D(rendererHost(renderer)),
})
/** Add a soft contact shadow beneath an object for this frame.
 * @param renderer - Current frame renderer.
 * @param pool - Position, radius, strength and optional aspect ratio.
 * @example `drawContactPool(renderer, { position3D, radius: 1, strength: 0.8 })` */
export function drawContactPool(renderer: Renderer, pool: ContactPool) {
  renderer.shared(commands3D).contactPools.push({ ...pool, position3D: contactAt(renderer, pool.position3D) })
}
export function setLighting3D(renderer: Renderer, slot: LightSlot3D) {
  renderer.shared(commands3D).slot = slot
}
/**
 * Sets the 3D background colour.
 * @param renderer - Renderer for the current view.
 * @param color - Background colour to use.
 */
export function clear3D(renderer: Renderer, color: string) {
  renderer.shared(commands3D).background = color
}
/** Set the viewpoint for this frame.
 * @param renderer - Current frame renderer.
 * @param shot - Camera position, target and lens settings.
 * @example `camera(renderer, shoulderShot(view, settings))` */
export function camera(renderer: Renderer, shot: Shot) {
  const drawing = renderer.shared(commands3D)
  const rig = drawing.rig
  drawing.shot = rig && (rig.photo || shot === rig.saved || shot === rig.shot) ? rig.shot : cameraAt(renderer, shot)
}
/**
 * Sets lighting for 3D draws.
 * @param renderer - Renderer for the current view.
 * @param settings - Light configuration for the scene.
 */
export function light(renderer: Renderer, settings: SceneLight3D) {
  renderer.shared(commands3D).light = { ...settings, sunDirection3D: sunlightAt(renderer, settings.sunDirection3D) }
}
export function queue(renderer: Renderer, shape: Shape, placement: Placement) {
  const drawing = renderer.shared(commands3D)
  const index = drawing.count++
  const entry = (drawing.pool[index] ??= { shape, placement: { position3D: { x: 0, y: 0, z: 0 } } })
  entry.shape = shape
  const saved = entry.placement
  Object.assign(saved.position3D, placement.position3D)
  if (placement.scale3D) Object.assign((saved.scale3D ??= { x: 1, y: 1, z: 1 }), placement.scale3D)
  else delete saved.scale3D
  if (placement.rotation3D) Object.assign((saved.rotation3D ??= { x: 0, y: 0, z: 0, w: 1 }), placement.rotation3D)
  else delete saved.rotation3D
  saved.bark = placement.bark ?? false
  if (placement.owner !== undefined) saved.owner = placement.owner
  else delete saved.owner
  saved.sortingLayer = placement.sortingLayer
  saved.order = placement.order
  if (placement.shading) saved.shading = placement.shading
  else delete saved.shading
  if (placement.material) saved.material = placement.material
  else delete saved.material
  if (placement.instanceUniforms) saved.instanceUniforms = placement.instanceUniforms
  else delete saved.instanceUniforms
  saved.fade = (placement.fade ?? 1) < 1 && motionLevel(renderer) ? 0 : placement.fade
  saved.color = placement.color ?? '#ffffff'
}
/** Draw a unit box transformed by its placement.
 * @param renderer - Current frame renderer.
 * @param placement - Position, optional transform and surface settings.
 * @example `drawBox(renderer, { position3D, color: '#c87219' })` */
export const drawBox = (renderer: Renderer, placement: Placement) =>
  queue(renderer, 'box', placementAt(renderer, 'box', placement))
/**
 * Queues a plane for drawing.
 * @param renderer - Renderer for the current view.
 * @param placement - Plane transform and appearance.
 */
export const drawPlane = (renderer: Renderer, placement: Placement) =>
  queue(renderer, 'plane', placementAt(renderer, 'plane', placement))
/**
 * Queues a capsule for drawing.
 * @param renderer - Renderer for the current view.
 * @param placement - Capsule transform and appearance.
 */
export const drawCapsule = (renderer: Renderer, placement: Placement) =>
  queue(renderer, 'capsule', placementAt(renderer, 'capsule', placement))
export function queueFigure3D(renderer: Renderer, shape: FigureDraw, placement: Placement) {
  queue(renderer, shape, placement)
}
/**
 * Queues an instance of a model asset.
 * @param renderer - Renderer for the current view.
 * @param asset - Registered model key.
 * @param placement - Instance transform and appearance.
 */
export const drawModel = (renderer: Renderer, asset: string, placement: Placement) =>
  queue(renderer, { asset }, placementAt(renderer, 'model:' + asset, placement))
/** Place a picture in the 3D scene for this frame.
 * @param renderer - Current frame renderer.
 * @param id - Picture id or live render texture.
 * @param sprite - Placement and display settings.
 * @example `drawSprite3D(renderer, 'flag', { position3D, owner: 42 })` */
export function drawSprite3D(renderer: Renderer, id: SpritePicture, sprite: Sprite) {
  queue(renderer, spriteCommand(id, sprite), sprite)
}
/**
 * Queues the drawable objects in a resolved scene.
 * @param renderer - Renderer for the current view.
 * @param scene - Scene to draw.
 */
export function drawScene(renderer: Renderer, scene: ResolvedScene, { fade }: { fade?: Record<string, number> } = {}) {
  const hidden = rendererHost(renderer).parts.get(Symbol.for('@automataframework/3d/hidden')) as
    readonly string[] | undefined
  if (scene.sortingLayers) renderer.shared(commands3D).sortingLayers = scene.sortingLayers
  for (const [index, item] of scene.objects.entries()) {
    const card = item.components?.sprite3D as
      (Omit<Sprite, 'position3D' | 'rotation3D'> & { picture: string }) | undefined
    if (!item.visible || hidden?.includes(item.id) || (!item.model && !card)) continue
    const world = worldAt(renderer, item.id, item.world, scene.currentWorld && (() => scene.currentWorld!(item.id)))
    if (card) {
      const transform = decompose3D(world)
      if (transform) {
        const { position3D, rotation3D, scale3D } = transform
        const sprite = { owner: index + 1, ...card, position3D, rotation3D }
        queue(renderer, { picture: card.picture, sprite, size: [scale3D.x, scale3D.y] }, sprite)
      }
    }
    if (!item.model) continue
    const finish = item.components?.material3D as
      Pick<Placement, 'material' | 'shading' | 'instanceUniforms'> | undefined
    queue(
      renderer,
      { asset: item.model, surface: item.surface, world: world.slice() },
      {
        position3D: { x: world[12]!, y: world[13]!, z: world[14]! },
        ...finish,
        fade: fade && Object.hasOwn(fade, item.id) ? fade[item.id] : undefined,
        owner: index + 1,
      },
    )
  }
}
