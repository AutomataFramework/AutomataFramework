import {
  createContext,
  newState,
  provide,
  type Game,
  type GameDefinition,
  type OpenStage,
} from '@automataframework/core'
import { openStage3D, type BuiltScene3D, type FramePipeline3D, type GraphicsBackend3D } from '@automataframework/3d'
import { vintageDefaults3D, type VintageSettings3D } from '../settings/settings.ts'
import { pipeline3D } from '../pipeline/pipeline.ts'

type Station = { station: string; settings: Partial<VintageSettings3D> }
export function vintageInspection3D<State>(
  options: Parameters<OpenStage>[0] & { canvas: HTMLCanvasElement },
  scene: BuiltScene3D,
  views: Station[],
  game: (background: boolean, station?: string) => Game<State> | GameDefinition<State>,
  subject: number,
) {
  const settings = { ...vintageDefaults3D }
  const counts = { triangles: 0, drawCalls: 0 }
  const camera = { near: 0.1, far: 400 }
  let backend: GraphicsBackend3D
  const pipeline = pipeline3D(settings, counts)
  const look: FramePipeline3D = {
    ...pipeline,
    name: 'inspection',
    resize() {},
    open(graphics, built, tier) {
      backend = graphics
      pipeline.open(graphics, built, tier)
      pipeline.resize(640, 360)
    },
    draw(frame, shot, hooks) {
      camera.near = shot.near ?? 0.1
      camera.far = shot.far ?? 400
      pipeline.draw(frame, shot, hooks)
    },
  }
  async function open() {
    const own = createContext()
    const size: [number, number] = [640, 360]
    const manifest = { ...options.manifest, look3D: look.name, size, grows: 'both' as const }
    const start = openStage3D({ scene, looks: [look] })
    const stage = await provide(own, () => start({ ...options, manifest }))
    try {
      const state = provide(own, () => newState(game(false), { players: 1, seed: 7 }))
      return { stage, state }
    } catch (error) {
      stage.release()
      throw error
    }
  }
  let session: Awaited<ReturnType<typeof open>> | undefined
  return {
    stations: () => views.map(({ station }) => ({ station, look: pipeline.name })),
    async render(request: { station: string; offset: number; layers: boolean }) {
      const view = views.find(({ station }) => station === request.station)
      if (!view) throw RangeError('Unknown Vintage station.')
      for (const key of Object.keys(settings)) Reflect.deleteProperty(settings, key)
      Object.assign(settings, vintageDefaults3D, view.settings, { time: () => 0 })
      const { stage, state } = (session ??= await open())
      stage.fit(640, 360, { left: request.offset, top: 0, width: 640, height: 360 })
      if (request.layers) stage.draw(game(true, view.station), state)
      const background = request.layers ? (await stage.readTargets3D()).colour : undefined
      stage.draw(game(false, view.station), state)
      const { width, height, colour: pixels, owner: ownerIds, depth } = await stage.readTargets3D()
      const image = { width, height, pixels }
      if (!background) return image
      const owners = Array.from({ length: 65536 }, (_, id) => (id === subject ? 'figure' : id ? 'owner-' + id : 'sky'))
      const points = settings.pointLights?.filter((light) => light.strength > 0 && light.radius > 0) ?? []
      const lights = Math.min(32, points.length) + Number((settings.sun?.strength ?? 0.43) > 0)
      const { near, far } = camera
      const linear = Uint8Array.from(depth, (d) => Math.round((255 * near * d) / (far - d * (far - near))))
      return {
        ...image,
        layers: { owners, ownerIds, figure: 'figure', lights, ...counts, depth: linear, background },
      }
    },
    release() {
      session?.stage.release()
      session = undefined
      return backend?.gpuBytes() ?? 0
    },
  }
}
