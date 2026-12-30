import {
  createSimulation,
  defineGame,
  drawFrame,
  picking,
  editorOverlay,
  editorPanes,
  engineFor,
  hashState,
  openRenderer,
  type ViewPane,
} from '@automataframework/core'
import { gradeFilter, lcdFilter, openRenderOwner, screenPass } from '@automataframework/core/render'
import {
  module3D,
  render,
  plainLook,
  editorModule3D,
  editorCamera3D,
  editorRay,
  drawBox,
  camera as drawCamera,
  clear3D,
} from '../../../src/index.ts'
import { manifest } from '../../lib/blockout/game.ts'

const camera = (x: number) => ({
  position3D: { x, y: 0, z: 4 },
  target3D: { x, y: 0, z: 0 },
  near: 0.1,
  far: 100,
  projection: { type: 'perspective' as const, fieldOfView: 45 },
})

export async function overlay(api: 'webgpu' | 'webgl2') {
  const canvas = document.createElement('canvas')
  document.body.append(canvas)
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  let visible = true
  const game = defineGame({
    modules: [module3D({ looks: [plainLook()], filters: [lcdFilter] }), editorModule3D()],
    start: () => ({}),
    systems: {
      onPrepare: [
        (_, renderer) => {
          clear3D(renderer, '#000000')
          drawCamera(renderer, camera(0))
          if (visible)
            for (const [index, color] of ['#ff0000', '#00ff00', '#0000ff'].entries())
              drawBox(renderer, { position3D: { x: index * 6, y: 0, z: 0 }, color, owner: index + 1 })
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  using renderer = await openRenderer(plan, {
    parent: document.body,
    canvas,
    manifest: { ...manifest, size: [96, 32] },
    read: async () => new Blob(),
  })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const state = hashState(simulation)
  const stage = renderer.shared(render)
  stage.setLook({ filters: [{ id: 'glass', name: 'lcd', on: true, settings: { mask: 0, grid: 0, persistence: 0.5 } }] })
  let time = 0
  const draw = () => drawFrame(simulation, renderer, (time += 100))
  const capture = async () => {
    const film = document.createElement('canvas')
    film.width = canvas.width
    film.height = canvas.height
    const context = film.getContext('2d')!
    context.drawImage(canvas, 0, 0)
    const pixels = context.getImageData(0, 0, film.width, film.height).data
    const { colour, depth, owner: ids } = await stage.readTargets()
    const picture = owner.targets.get('screen')
    const { width, height } = picture.description
    const portrait = owner.renderTexture('portrait', { width, height, colour: 'rgba8unorm' })
    const pass = screenPass(owner.renderer)
    let offscreen
    try {
      pass.draw(owner.programs.program(gradeFilter.shader), portrait.target, {
        picture,
        film: gradeFilter.uniforms({}, { width, height, tick: 0, tickProgress: 0, milliseconds: 0 }),
      })
      offscreen = await portrait.read()
    } finally {
      pass.destroy()
      portrait.destroy()
    }
    return Promise.all(
      [pixels, colour, depth, ids, offscreen, await stage.readScreen3D()].map(async (bytes) =>
        Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice()))),
      ),
    )
  }
  draw()
  const original = await capture()
  editorOverlay(renderer, {
    marks: [
      {
        type: 'line',
        from: { x: 0, y: 0, z: 0 },
        to: { x: 10, y: 0, z: 0 },
        width: 6,
        layer: 'grid',
        colour: '#ffffff',
        behind: 'onTop',
      },
    ],
  })
  draw()
  const clean = await capture()
  const layer = canvas.nextElementSibling as HTMLCanvasElement
  const centre = (i: number) =>
    Array.from(
      layer
        .getContext('2d')!
        .getImageData(Math.floor((layer.width * (i + 0.5)) / 3), Math.floor(layer.height / 2), 1, 1).data,
    )
  const mark = centre(1)
  const pane = (index: number): ViewPane => ({
    id: String(index),
    area: { left: index * 32, top: 0, width: 32, height: 32 },
    view: index ? { type: 'free', camera: camera(index * 6) } : { type: 'game' },
    resolution: 1,
    framesPerSecond: 60,
    show: [],
  })
  editorPanes(renderer, [0, 1, 2].map(pane))
  draw()
  const first = [0, 1, 2].map(centre)
  const picks = renderer.shared(picking)
  const ids = (names: string[]) =>
    Promise.all(names.map(async (id) => (await picks.at(16, 16, { pane: id, layers: ['object'] }))?.id))
  const perspective = await ids(['0', '1', '2'])
  const mesh = editorRay(renderer, { origin3D: camera(6).position3D, direction3D: { x: 0, y: 0, z: -1 } }, 2, '1')
  visible = false
  draw()
  const history = [0, 1, 2].map(centre)
  visible = true
  const projection = { type: 'orthographic', height: 3 } as const
  const top = { ...camera(6), position3D: { x: 6, y: 5, z: 0 }, projection }
  const side = { ...camera(12), position3D: { x: 16, y: 0, z: 0 }, projection }
  editorPanes(renderer, [
    pane(0),
    { ...pane(1), id: 'plan', view: { type: 'plan', camera: top, cutAt: 1 } },
    { ...pane(2), id: 'side', view: { type: 'free', camera: side } },
  ])
  draw()
  const orthographic = await ids(['0', 'plan', 'side'])
  const planPixels = centre(1)
  const sideView = centre(2)
  const pixels = () =>
    Array.from(layer.getContext('2d')!.getImageData(0, 0, Math.round(32 * devicePixelRatio), layer.height).data)
  const overhead = { ...top, up3D: { x: 0, y: 0, z: -1 }, near: 4 }
  editorPanes(renderer, [{ ...pane(0), id: 'reference', view: { type: 'free', camera: overhead } }])
  draw()
  const reference = pixels()
  editorPanes(renderer, [{ ...pane(0), id: 'overhead', view: { type: 'plan', camera: top, cutAt: 1 } }])
  draw()
  const samePlan = pixels().every((value, index) => value === reference[index])
  const views = Object.values(stage.look().passes).map((tier) => tier.views)
  editorPanes(renderer, [
    pane(0),
    { ...pane(1), id: 'below', view: { type: 'plan', camera: top, cutAt: -1 } },
    { ...pane(2), id: 'front', view: { type: 'free', camera: { ...camera(12), projection } } },
  ])
  draw()
  const below = centre(1)
  const front = centre(2)
  editorPanes(renderer, null)
  editorOverlay(renderer, null)
  visible = true
  editorCamera3D(renderer, camera(6))
  draw()
  const shifted = await stage.readTargets()
  editorCamera3D(renderer, null)
  draw()
  const restored = await stage.readTargets()
  const middle = Math.floor(shifted.height / 2) * shifted.width + Math.floor(shifted.width / 2)
  return {
    api: owner.gpu.api,
    excluded: layer.dataset.film,
    original,
    perspective,
    orthographic,
    mesh,
    clean,
    mark,
    first,
    history,
    planView: planPixels,
    samePlan,
    views,
    sideView,
    below,
    front,
    shifted: shifted.owner[middle],
    restored: restored.owner[middle],
    unchanged: state === hashState(simulation),
    nodes: stage.trace3D().map((node) => node.node),
  }
}
