import { loadModels3D } from '../assets/load.ts'
import { type OpenStage, partOf } from '@automataframework/core'
import { type Shot3D, defaultShot3D } from '../camera/camera.ts'
import { type GraphicsBackend3D, type Batch3D } from '../backend/backend.ts'
import type { Matrix4 } from '../maths/matrix.ts'
import { type Placement3D, type Light3D, channels3D } from '../surfaces/surfaces.ts'
import { meshSurface3D } from '../mesh-surface/mesh.ts'
import { shapes3D } from '../shapes/shapes.ts'
type Shape = keyof typeof shapes3D | { asset: string }
const key = Symbol()
const sunlight = { sunDirection3D: { x: 0.42, y: 0.82, z: 0.38 }, ambient: 0.38 }
function commands() {
  return partOf(key, () => ({
    shot: defaultShot3D,
    light: sunlight,
    background: '#000000',
    count: 0,
    pool: [] as { shape: Shape; placement: Placement3D }[],
  }))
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
  saved.color = placement.color ?? '#ffffff'
}
export const drawBox3D = (placement: Placement3D) => queue('box', placement)
export const drawPlane3D = (placement: Placement3D) => queue('plane', placement)
export const drawCapsule3D = (placement: Placement3D) => queue('capsule', placement)

export const drawModel3D = (asset: string, placement: Placement3D) => queue({ asset }, placement)
export function drawing3D(backend: GraphicsBackend3D) {
  const surface = meshSurface3D(backend)
  const geometry = new Map<Shape, Batch3D['geometry']>()
  let models = new Map<string, Batch3D['geometry'][]>()
  const pool: Batch3D[] = []
  const draws: Batch3D[] = []
  const drawing = commands()
  return {
    async load(options: Pick<Parameters<OpenStage>[0], 'read' | 'manifest'>) {
      models = await loadModels3D(backend, surface, options)
    },
    begin() {
      drawing.count = 0
      drawing.shot = defaultShot3D
      drawing.light = sunlight
      drawing.background = '#000000'
    },
    drawing,
    render(projection: Matrix4, count: (name: string) => void) {
      draws.length = 0
      for (let index = 0; index < drawing.count; index++) {
        const { shape, placement } = drawing.pool[index]!
        function submit(prepared: Batch3D['geometry']) {
          const batch = (pool[draws.length] ??= { geometry: prepared, uniforms: new Float32Array(40) })
          batch.geometry = prepared
          surface.draw(batch, placement, projection, drawing.light, index + 1)
          draws.push(batch)
        }
        if (typeof shape !== 'string') {
          const parts = models.get(shape.asset)
          if (!parts) throw new Error('List ' + shape.asset + ' as a model3D asset in automata.json.')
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
      backend.drawSurfaces({ program: surface.program, background: channels3D(drawing.background), draws })
    },
  }
}
