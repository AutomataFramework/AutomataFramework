import type { SpriteCommand } from '../sprites/sprite.ts'
import type { Sprite3D } from '../scene/sprite-entity.ts'
import { decompose3D } from '../rig/rig.ts'
import {
  type Shading,
  type Renderer,
  type Vector3D,
  type SimulationHost,
  rendererHost,
  rendererShared,
  motionLevel,
} from '@automataframework/core'
import { type Shot3D, defaultShot3D } from '../cameras/camera.ts'
import type { Batch3D, FigureBatch3D } from './list.ts'
import type { PreparedModel3D } from './load.ts'
import type { ResolvedScene3D } from '../scene/resolve.ts'
import type { Matrix4 } from '../geometry/matrix.ts'
import type { Placement3D, SceneLight3D, LightSlot3D } from '../surfaces/surfaces.ts'
import { cameraAt, contactAt, placementAt, sunlightAt, worldAt } from '../motion/motion.ts'
import type { shapes3D } from './shapes.ts'
type DrawnRig = { saved: Shot3D; shot: Shot3D; fades: Readonly<Record<string, number>> }
type FigureDraw = {
  root: Placement3D['position3D']
  parts: Batch3D['geometry'][]
  data: Pick<FigureBatch3D, 'figure' | 'joints' | 'layerMask' | 'tag'>
}
type Shape =
  | keyof typeof shapes3D
  | { parts: Batch3D['geometry'][] }
  | FigureDraw
  | SpriteCommand
  | { asset: string; world?: Matrix4; surface?: PreparedModel3D['preferred'] | undefined }

export const sunlight = { sunDirection3D: { x: 0.42, y: 0.82, z: 0.38 }, ambient: 0.38 }
export type ContactPool3D = { position3D: Vector3D; radius: number; strength: number; aspect?: number }
export function frameCommands3D(own: SimulationHost) {
  return {
    own,
    shading: new Set<Shading>(),
    sprites: [] as import('@automataframework/core').QuadOptions[],
    anonymous: new Map<string, () => void>(),
    warned: new Set<string>(),
    contactPools: [] as ContactPool3D[],
    quality: 3 as 1 | 2 | 3,
    slot: undefined as LightSlot3D | undefined,
    rig: undefined as DrawnRig | undefined,
    shot: defaultShot3D,
    light: sunlight,
    background: '#000000',
    sortingLayers: [] as readonly string[],
    count: 0,
    pool: [] as { shape: Shape; placement: Placement3D }[],
  }
}
export const commands3D = rendererShared('commands3D', {
  create: (renderer) => frameCommands3D(rendererHost(renderer)),
})
export function drawContactPool3D(renderer: Renderer, pool: ContactPool3D) {
  renderer.shared(commands3D).contactPools.push({ ...pool, position3D: contactAt(renderer, pool.position3D) })
}
export function setLighting3D(renderer: Renderer, slot: LightSlot3D) {
  renderer.shared(commands3D).slot = slot
}
export function clear3D(renderer: Renderer, color: string) {
  renderer.shared(commands3D).background = color
}
export function camera3D(renderer: Renderer, shot: Shot3D) {
  const drawing = renderer.shared(commands3D)
  const rig = drawing.rig
  drawing.shot = rig && (shot === rig.saved || shot === rig.shot) ? rig.shot : cameraAt(renderer, shot)
}
export function light3D(renderer: Renderer, light: SceneLight3D) {
  renderer.shared(commands3D).light = { ...light, sunDirection3D: sunlightAt(renderer, light.sunDirection3D) }
}
export function queue(renderer: Renderer, shape: Shape, placement: Placement3D) {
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
  if (placement.shading) saved.shading = placement.shading
  else delete saved.shading
  if (placement.material) saved.material = placement.material
  else delete saved.material
  if (placement.instanceUniforms) saved.instanceUniforms = placement.instanceUniforms
  else delete saved.instanceUniforms
  saved.fade = (placement.fade ?? 1) < 1 && motionLevel(renderer) ? 0 : placement.fade
  saved.color = placement.color ?? '#ffffff'
}
export const drawBox3D = (renderer: Renderer, placement: Placement3D) =>
  queue(renderer, 'box', placementAt(renderer, 'box', placement))
export const drawPlane3D = (renderer: Renderer, placement: Placement3D) =>
  queue(renderer, 'plane', placementAt(renderer, 'plane', placement))
export const drawCapsule3D = (renderer: Renderer, placement: Placement3D) =>
  queue(renderer, 'capsule', placementAt(renderer, 'capsule', placement))

export function queueFigure3D(renderer: Renderer, shape: FigureDraw, placement: Placement3D) {
  queue(renderer, shape, placement)
}
export const drawModel3D = (renderer: Renderer, asset: string, placement: Placement3D) =>
  queue(renderer, { asset }, placementAt(renderer, 'model:' + asset, placement))

export function drawSprite3D(renderer: Renderer, id: string, sprite: Sprite3D) {
  queue(renderer, { picture: id, sprite: { ...sprite } }, sprite)
}

export function drawScene3D(
  renderer: Renderer,
  scene: ResolvedScene3D,
  { fade }: { fade?: Record<string, number> } = {},
) {
  if (scene.sortingLayers) renderer.shared(commands3D).sortingLayers = scene.sortingLayers
  for (const [index, item] of scene.objects.entries()) {
    const card = item.components?.sprite3D as
      (Omit<Sprite3D, 'position3D' | 'rotation3D'> & { picture: string }) | undefined
    if (!item.visible || (!item.model && !card)) continue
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
      Pick<Placement3D, 'material' | 'shading' | 'instanceUniforms'> | undefined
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
