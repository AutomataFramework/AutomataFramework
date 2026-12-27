import {
  createSimulationHost,
  newState,
  engineFor,
  gameFromPlan,
  openRenderer,
  drawFrame,
  type PrepareSystem,
  type GameDefinition,
  type OpenStage,
} from '@automataframework/core'
import { defineLook3D } from '../../look-definition/definition.ts'
import { module3D, render, type BuiltScene } from '../../index.ts'
import { vintageDefaults, type VintageSettings } from '../settings/settings.ts'
import { vintageSceneFiles } from '../../look/stock.ts'
import { vintageNodes } from './nodes.ts'
import { lookPresets } from '../../look/appearance-settings.ts'

type Station = { station: string; settings: Partial<VintageSettings> }
export function vintageInspection<State>(
  options: Parameters<OpenStage>[0] & { canvas: HTMLCanvasElement },
  scene: BuiltScene,
  views: Station[],
  game: (background: boolean, station?: string) => GameDefinition<State>,
  subject: number,
) {
  const settings = { ...vintageDefaults }
  const counts = { triangles: 0, drawCalls: 0 }
  const camera = { near: 0.1, far: 400 }
  const look = defineLook3D('inspection', lookPresets.vintage, scene, async () => {
    const built = await vintageSceneFiles(scene, options.read)
    return {
      nodes: (owner, _tier, passes, orthographic) => vintageNodes(owner, settings, built, passes, orthographic),
      observe({ camera: shot }) {
        camera.near = shot.near
        camera.far = shot.far
      },
    }
  })
  async function open() {
    const own = createSimulationHost()
    const size: [number, number] = [640, 360]
    const manifest = { ...options.manifest, look3D: look.name, size, grows: 'both' as const }
    const definition = game(false)
    let prepare: PrepareSystem<State>
    const source: GameDefinition<State> = {
      ...definition,
      modules: [module3D({ looks: [look] })],
      systems: { onPrepare: [(view, renderer) => prepare(view, renderer)] },
    }
    const { plan } = await engineFor(source).build({ content: null })
    const renderer = await openRenderer(plan, { host: own, ...options, manifest })
    const stage = renderer.shared(render)
    try {
      const active = gameFromPlan(source, plan, renderer)
      const state = newState(active, { players: 1, seed: 7 }, own)
      function draw(background: boolean, station: string) {
        const system = game(background, station).systems?.onPrepare?.[0]
        if (typeof system !== 'function') throw Error('Give inspection a prepare system.')
        prepare = system
        drawFrame(active, state)
      }
      return { stage, draw, renderer }
    } catch (error) {
      renderer.destroy()
      throw error
    }
  }
  let session: Awaited<ReturnType<typeof open>> | undefined
  return {
    stations: () => views.map(({ station }) => ({ station, look: 'vintage' })),
    async render(request: { station: string; offset: number; layers: boolean }) {
      const view = views.find(({ station }) => station === request.station)
      if (!view) throw RangeError('Unknown Vintage station.')
      for (const key of Object.keys(settings)) Reflect.deleteProperty(settings, key)
      Object.assign(settings, vintageDefaults, view.settings, { time: () => 0 })
      const { stage, draw } = (session ??= await open())
      stage.fit(640, 360, { left: request.offset, top: 0, width: 640, height: 360 })
      if (request.layers) draw(true, view.station)
      const background = request.layers ? (await stage.readTargets3D()).colour : undefined
      draw(false, view.station)
      const { width, height, colour: pixels, owner: ownerIds, depth } = await stage.readTargets3D()
      for (const row of stage.trace3D().filter((entry) => entry.node === 'forward')) {
        counts.drawCalls = row.draws
        counts.triangles = row.triangles
      }
      const image = { width, height, pixels }
      if (!background) return image
      const owners = Array.from({ length: 65536 }, (_, id) => (id === subject ? 'figure' : id ? 'owner-' + id : 'sky'))
      const points = settings.pointLights?.filter((light) => light.power.retro > 0 && light.range > 0) ?? []
      const lights = Math.min(32, points.length) + Number((settings.sun?.strength ?? 0.43) > 0)
      const { near, far } = camera
      const linear = Uint8Array.from(depth, (d) => Math.round((255 * near * d) / (far - d * (far - near))))
      return {
        ...image,
        layers: { owners, ownerIds, figure: 'figure', lights, ...counts, depth: linear, background },
      }
    },
    release() {
      session?.renderer.destroy()
      const bytes = session?.stage.gpuBytes3D() ?? 0
      session = undefined
      return bytes
    },
  }
}
