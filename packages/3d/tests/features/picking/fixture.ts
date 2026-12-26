import {
  createSimulation,
  defineGame,
  drawFrame,
  engineFor,
  openRenderer,
  picking,
  pickViews,
  editorPanes,
  editorOverlay,
} from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import {
  camera3D,
  drawBox3D,
  drawSprite3D,
  module3D,
  plainLook3D,
  render3D,
  editorModule3D,
  editorRay3D,
  drawGizmoLine3D,
} from '../../../src/index.ts'
import { manifest } from '../../lib/blockout/game.ts'

const miss = () => null
export async function hits(api: 'webgpu' | 'webgl2') {
  const canvas = document.createElement('canvas')
  document.body.append(canvas)
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  const image = new OffscreenCanvas(2, 1)
  image.getContext('2d')!.fillRect(0, 0, 1, 1)
  const centre = { x: 0, y: 0, z: 0 }
  const views = [
    { type: 'perspective', fieldOfView: 45 },
    { type: 'orthographic', height: 4 },
  ] as const
  let projection: (typeof views)[number] = views[0]
  let front = 1,
    kind: 'solid' | 'blend' | 'raw' = 'solid'
  const game = defineGame({
    modules: [module3D({ looks: [plainLook3D()] }), editorModule3D()],
    systems: {
      onPrepare: [
        (_, renderer) => {
          camera3D(renderer, { position3D: { ...centre, z: 5 }, target3D: centre, projection })
          drawBox3D(renderer, { position3D: centre, scale3D: { x: 4, y: 3, z: 0.2 }, owner: 4097 })
          drawSprite3D(renderer, 'mask', {
            owner: 513,
            billboard: 'camera',
            position3D: { ...centre, z: front },
            pixelsPerUnit: 0.6,
            cutout: kind === 'blend' ? 0 : 0.5,
            shading: kind === 'raw' ? 'raw' : 'unlit',
          })
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  using renderer = await openRenderer(plan, {
    canvas,
    parent: document.body,
    manifest: { ...manifest, size: [96, 96], assets: [{ id: 'mask', kind: 'image', path: 'mask.png' }] },
    read: async () => image.convertToBlob(),
  })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const picks = renderer.shared(picking)
  const results = []
  let time = 0
  const draw = () => drawFrame(simulation, renderer, (time += 100))
  const sample = async (pane?: string) => {
    const id = async (x: number) => (await picks.at(x, 48, { layers: ['object'], ...(pane && { pane }) }))?.id
    return [await id(32), await id(64)]
  }
  canvas.style.width = canvas.style.height = '96px'
  editorPanes(renderer, [
    {
      id: 'copy',
      area: { left: 0, top: 0, width: 96, height: 96 },
      view: { type: 'game' },
      framesPerSecond: 60,
      resolution: 0.5,
      show: ['gizmos'],
    },
  ])
  async function check() {
    draw()
    const data = await renderer.shared(render3D).readTargets()
    const row = Math.floor(data.height / 2) * data.width
    return {
      owner: [1, 2].map((index) => String(data.owner[row + Math.floor((data.width * index) / 3)])),
      main: await sample(),
      pane: await sample('copy'),
    }
  }
  async function project(view: typeof projection) {
    projection = view
    kind = 'solid'
    front = 1
    const solid = await check()
    kind = 'blend'
    const blend = await check()
    front = -1
    const behind = await check()
    kind = 'raw'
    const hidden = await check()
    front = 1
    const raw = await check()
    return { solid, blend, behind, hidden, raw }
  }
  results.push(await project(views[0]), await project(views[1]))
  const ray = { origin3D: { ...centre, z: 5 }, direction3D: { ...centre, z: -1 } }
  const mesh = [editorRay3D(renderer, ray, 4097), editorRay3D(renderer, ray, 4097, 'copy')]
  const left = { ...centre, x: -1 },
    right = { ...centre, x: 1 }
  drawGizmoLine3D(renderer, left, right, { id: 'faint', width: 5, behind: 'faint' })
  draw()
  const faint = await picks.at(48, 48, { pane: 'copy' })
  editorPanes(renderer, null)
  editorOverlay(renderer, {
    marks: [{ type: 'outline', thing: '4097', layer: 'selection', colour: 'white', behind: 'onTop' }],
  })
  drawGizmoLine3D(renderer, left, right, { id: 'outlined', width: 5 })
  draw()
  const outlined = await picks.at(48, 48)
  editorOverlay(renderer, null)
  drawGizmoLine3D(renderer, left, right, { id: 'handle', width: 5 })
  draw()
  const gizmo = await picks.at(48, 48)
  draw()
  const next = await picks.at(48, 48)
  pickViews(renderer).query = {
    ground: miss,
    sweep: miss,
    areasAt: () => [],
    sight(from, to) {
      return { body: 'terrain', distance: from.z - to.z, ground: 'stone', position3D: from, normal3D: centre }
    },
  }
  const ground = await picks.at(48, 48, { layers: ['ground'] })
  return {
    api: owner.gpu.api,
    results,
    mesh,
    faint: faint?.id,
    outlined: outlined?.id,
    gizmo: gizmo?.id,
    next: next?.layer,
    ground,
  }
}
