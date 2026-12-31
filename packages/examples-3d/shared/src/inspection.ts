import * as core from '@automataframework/core'
import { module3D, render, type BuiltScene, type FrameDraws } from '@automataframework/3d'
import { createLook, vintage, type LookOptions, type LookControls } from '@automataframework/3d/look'

export type Station = {
  station: string
  settings: LookOptions & { atmosphere?: import('@automataframework/3d').Atmosphere; edges?: boolean }
}
export function vintageInspection<State>(
  options: Parameters<core.OpenStage>[0] & { canvas: HTMLCanvasElement },
  scene: BuiltScene,
  views: Station[],
  game: (background: boolean, station?: string) => core.GameDefinition<State>,
  subject: number,
) {
  let controls: LookControls
  let camera: FrameDraws['camera']
  const beforeDraw3D = (frame: FrameDraws) => (camera = frame.camera)
  async function open(settings: LookOptions) {
    const look = createLook(vintage, { ...settings, scene, ready: (value) => (controls = value) })
    const own = core.createSimulationHost()
    const size: [number, number] = [640, 360]
    const manifest = { ...options.manifest, look3D: look.name, size, grows: 'both' as const }
    let prepare: core.PrepareSystem<State>
    const source: core.GameDefinition<State> = {
      ...game(false),
      modules: [module3D({ looks: [look], beforeDraw3D })],
      systems: { onPrepare: [(view, renderer) => prepare(view, renderer)] },
    }
    const { plan } = await core.engineFor(source).build({ content: null })
    const renderer = await core.openRenderer(plan, { host: own, ...options, manifest })
    const stage = renderer.shared(render)
    try {
      const active = core.gameFromPlan(source, plan, renderer)
      const state = core.newState(active, { players: 1, seed: 7 }, own)
      function draw(background: boolean, station: string) {
        const system = game(background, station).systems?.onPrepare?.[0]
        if (typeof system !== 'function') throw Error('Give inspection a prepare system.')
        prepare = system
        core.drawFrame(active, state)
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
      const { atmosphere, edges = false, ...lighting } = view.settings
      const settings = { ...lighting, time: () => 0 }
      const { stage, draw } = (session ??= await open(settings))
      await controls.update(settings)
      stage.setLook({ atmosphere: atmosphere?.id ?? 'vintage-day' })
      stage.setLook3D({ edges })
      stage.fit(640, 360, { left: request.offset, top: 0, width: 640, height: 360 })
      if (request.layers) draw(true, view.station)
      const background = request.layers ? (await stage.readTargets3D()).colour : undefined
      draw(false, view.station)
      const { width, height, colour: pixels, owner: ownerIds, depth } = await stage.readTargets3D()
      const image = { width, height, pixels }
      if (!background) return image
      const owners = Array.from({ length: 65536 }, (_, id) => (id === subject ? 'figure' : id ? 'owner-' + id : 'sky'))
      const points = settings.lamps?.filter((light) => light.power.retro > 0 && light.range > 0) ?? []
      const lights = Math.min(32, points.length) + Number((settings.sun?.strength ?? 0.43) > 0)
      const { near = 0.1, far = 400 } = camera
      const { draws: drawCalls, triangles } = stage.trace3D().find((row) => row.node === 'forward')!
      const linear = Uint8Array.from(depth, (d) => Math.round((255 * near * d) / (far - d * (far - near))))
      return {
        ...image,
        layers: { owners, ownerIds, figure: 'figure', lights, drawCalls, triangles, depth: linear, background },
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
