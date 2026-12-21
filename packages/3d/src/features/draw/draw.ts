import { loadModels3D, modelStore3D, type PreparedModel3D } from '../assets/load.ts'
import { type OpenStage, length3D, subtract3D, motionLevel, partOf } from '@automataframework/core'
import { type Shot3D, defaultShot3D } from '../camera/camera.ts'
import { type GraphicsBackend3D, type Batch3D } from '../backend/backend.ts'
import type { DrawList3D, FigureBatch3D } from '../draw-list/list.ts'
import type { ResolvedScene3D } from '../scene-resolve/resolve.ts'
import { multiply3D, type Matrix4 } from '../maths/matrix.ts'
import { type Placement3D, type Light3D, type LightSlot3D, channels3D } from '../surfaces/surfaces.ts'
import { meshSurface3D } from '../mesh-surface/mesh.ts'
import { shapes3D } from '../shapes/shapes.ts'
type FigureDraw = {
  root: Placement3D['position3D']
  parts: Batch3D['geometry'][]
  data: Pick<FigureBatch3D, 'figure' | 'joints' | 'layerMask' | 'tag'>
}
type Shape =
  | keyof typeof shapes3D
  | FigureDraw
  | { asset: string; world?: Matrix4; surface?: PreparedModel3D['preferred'] | undefined }
const key = Symbol()
const sunlight = { sunDirection3D: { x: 0.42, y: 0.82, z: 0.38 }, ambient: 0.38 }
function commands() {
  return partOf(key, () => ({
    quality: 3 as 1 | 2 | 3,
    slot: undefined as LightSlot3D | undefined,
    shot: defaultShot3D,
    light: sunlight,
    background: '#000000',
    count: 0,
    pool: [] as { shape: Shape; placement: Placement3D }[],
  }))
}
export function setLighting3D(slot: LightSlot3D) {
  commands().slot = slot
}
export function clear3D(color: string) {
  commands().background = color
}
export function camera3D(shot: Shot3D) {
  commands().shot = shot
}
export function light3D(light: Light3D) {
  commands().light = light
}
function queue(shape: Shape, placement: Placement3D) {
  const drawing = commands()
  const index = drawing.count++
  const entry = (drawing.pool[index] ??= { shape, placement: { position3D: { x: 0, y: 0, z: 0 } } })
  entry.shape = shape
  const saved = entry.placement
  Object.assign(saved.position3D, placement.position3D)
  if (placement.scale3D) Object.assign((saved.scale3D ??= { x: 1, y: 1, z: 1 }), placement.scale3D)
  else delete saved.scale3D
  if (placement.rotation3D) Object.assign((saved.rotation3D ??= { x: 0, y: 0, z: 0, w: 1 }), placement.rotation3D)
  else delete saved.rotation3D
  if (placement.owner !== undefined) saved.owner = placement.owner
  else delete saved.owner
  if (placement.material) saved.material = placement.material
  else delete saved.material
  saved.fade = (placement.fade ?? 1) < 1 && motionLevel() ? 0 : placement.fade
  saved.color = placement.color ?? '#ffffff'
}
export const drawBox3D = (placement: Placement3D) => queue('box', placement)
export const drawPlane3D = (placement: Placement3D) => queue('plane', placement)
export const drawCapsule3D = (placement: Placement3D) => queue('capsule', placement)

export function queueFigure3D(shape: FigureDraw, placement: Placement3D) {
  queue(shape, placement)
}
export const drawModel3D = (asset: string, placement: Placement3D) => queue({ asset }, placement)

export function drawScene3D(scene: ResolvedScene3D, { fade }: { fade?: Record<string, number> } = {}) {
  for (const [index, item] of scene.objects.entries()) {
    if (!item.visible || !item.model) continue
    const finish = item.components?.material3D as { material: string } | undefined
    queue(
      { asset: item.model, surface: item.surface, world: item.world.slice() },
      {
        position3D: { x: item.world[12]!, y: item.world[13]!, z: item.world[14]! },
        ...(finish && { material: finish.material }),
        fade: fade && Object.hasOwn(fade, item.id) ? fade[item.id] : undefined,
        owner: index + 1,
      },
    )
  }
}
// Parent scales and child rotations can shear a mesh. Transform its normals by the inverse transpose.
function worldUniforms(world: Matrix4, projection: Matrix4, uniforms: Matrix4) {
  multiply3D(projection, world, uniforms)
  const normal = uniforms.subarray(16, 32)
  for (let column = 0; column < 3; column++) {
    const a = ((column + 1) % 3) * 4,
      b = ((column + 2) % 3) * 4
    for (let row = 0; row < 3; row++) {
      const first = (row + 1) % 3,
        second = (row + 2) % 3
      normal[column * 4 + row] = world[a + first]! * world[b + second]! - world[a + second]! * world[b + first]!
    }
  }
  const determinant = world[0]! * normal[0]! + world[1]! * normal[1]! + world[2]! * normal[2]!
  for (let index = 0; index < 12; index++) normal[index] = normal[index]! / determinant
}
export function drawing3D(backend: GraphicsBackend3D) {
  const surface = meshSurface3D(backend)
  const geometry = new Map<Shape, Batch3D['geometry']>()
  const models = modelStore3D(backend)
  const pool: Batch3D[] = []
  const draws: Batch3D[] = []
  const drawing = commands()
  return {
    async load(options: Pick<Parameters<OpenStage>[0], 'read' | 'manifest'>) {
      for (const [id, model] of await loadModels3D(backend, surface, options)) models.set(id, model)
    },
    begin() {
      drawing.slot = undefined
      drawing.count = 0
      drawing.shot = defaultShot3D
      drawing.light = sunlight
      drawing.background = '#000000'
    },
    drawing,
    render(projection: Matrix4, count: (name: string) => void) {
      const { solid, faded } = this.list(projection, count)
      backend.drawSurfaces(solid)
      return faded
    },
    list(projection: Matrix4, count: (name: string) => void): DrawList3D {
      draws.length = 0
      let batches = 0
      const faded: DrawList3D['faded'] = []
      for (let index = 0; index < drawing.count; index++) {
        const { shape, placement } = drawing.pool[index]!
        const weight = placement.fade ?? 1
        if (weight <= 0) continue
        const group: Batch3D[] = weight < 1 ? [] : draws
        if (group !== draws) {
          faded.push({
            program: surface.program,
            draws: group,
            weight,
            owner: placement.owner ?? index + 1,
            distance: length3D(subtract3D(placement.position3D, drawing.shot.position3D)),
          })
        }
        const figure = typeof shape !== 'string' && 'root' in shape
        const light =
          drawing.slot?.(figure ? shape.root : placement.position3D, figure, placement.material, drawing.light) ??
          drawing.light
        function submit(prepared: Batch3D['geometry']) {
          const layer = prepared.layer ?? 0
          if (figure && !((shape.data.layerMask >>> layer) & 1)) return
          const batch = (pool[batches++] ??= { geometry: prepared, uniforms: new Float32Array(40) })
          batch.geometry = prepared
          surface.draw(batch, placement, projection, light, index + 1)
          if (typeof shape !== 'string' && 'world' in shape && shape.world)
            worldUniforms(shape.world, projection, batch.uniforms)
          if (figure) {
            const part: FigureBatch3D = { ...batch, ...shape.data, layer }
            if (prepared.regions) part.regionBuffer = prepared.regions
            group.push(part)
            count('figure3D')
          } else group.push(batch)
        }
        if (typeof shape !== 'string') {
          if ('parts' in shape) {
            for (const part of shape.parts) submit(part)
            continue
          }
          const model = models.get(shape.asset)
          if (!model) throw new Error('List ' + shape.asset + ' as a model3D asset in automata.json.')
          const requested = shape.surface ?? model.preferred
          const parts = model[requested]
          if (!parts)
            throw new Error(
              shape.asset +
                (requested === 'splat' ? ' has no splats in it.' : ' has no triangle mesh.') +
                ' Set the surface to "' +
                model.preferred +
                '".',
            )
          for (const part of parts) submit(part)
          count('model3D')
          continue
        }
        let prepared = geometry.get(shape)
        if (!prepared) {
          prepared = surface.prepare(shapes3D[shape]())
          geometry.set(shape, prepared)
        }
        submit(prepared)
        count(shape)
      }
      const solid = { program: surface.program, background: channels3D(drawing.background), draws }
      return { projection, solid, faded }
    },
  }
}
