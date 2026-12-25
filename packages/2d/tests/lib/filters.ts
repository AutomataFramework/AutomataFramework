import {
  createSimulation,
  defineGame,
  drawFrame,
  editorOverlay,
  editorPanes,
  engineFor,
  hashState,
  openRenderer,
  type ViewPane,
} from '@automataframework/core'
import { gradeFilter, lcdFilter, type FilterEntry } from '@automataframework/core/render'
import { module2D, editorModule2D, editorCamera2D, clear2D, drawRect2D } from '../../src/index.ts'

const centres = (bytes: number[]) => [16, 48, 80].map((x) => bytes.slice((16 * 96 + x) * 4, (16 * 96 + x) * 4 + 3))
const pane = (x: number, index: number): ViewPane => ({
  id: String(index),
  area: { left: index * 32, top: 0, width: 32, height: 32 },
  view: { type: 'flat', view: { position2D: { x, y: 16 }, zoom: 4 } },
  resolution: 1,
  framesPerSecond: 60,
  show: [],
})

export async function filters() {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 32
  document.body.append(canvas)
  const colours = ['#ff0000', '#00ff00', '#0000ff']
  const game = defineGame({
    modules: [module2D({ canvas, pixelArt: true, filters: [gradeFilter] }), editorModule2D()],
    start: () => ({}),
    systems: {
      onPrepare: [
        (_, renderer) => {
          clear2D(renderer)
          colours.forEach((colour, i) => drawRect2D(renderer, i * 32, 0, 32, 32, colour))
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  using renderer = await openRenderer(plan, { parent: document.body })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const { started, stage2D } = await import('../../src/renderer/renderer.ts')
  const live = started(renderer)
  const state = hashState(simulation)
  const copy = document.createElement('canvas')
  copy.width = 96
  copy.height = 32
  const context = copy.getContext('2d')!
  function pixels(input: HTMLCanvasElement) {
    context.drawImage(input, 0, 0, 96, 32)
    return Array.from(context.getImageData(0, 0, 96, 32).data)
  }
  let time = 0
  function draw() {
    drawFrame(simulation, renderer, (time += 100))
    return pixels(canvas)
  }
  const entry: FilterEntry = { id: 'grade', name: 'grade', on: true, settings: {} }
  const neutral = draw()
  live.cards.configure([])
  const original = draw()
  live.cards.configure(
    [gradeFilter],
    [{ ...entry, settings: { contrast: -0.3, saturation: -0.35, temperature: 0.1, vignette: 0.25 } }],
  )
  const graded = draw()
  live.cards.configure(
    [lcdFilter],
    [{ id: 'panel', name: 'lcd', on: true, settings: { mask: 0, grid: 0, persistence: 0.5 } }],
  )
  editorPanes(renderer, [16, 48, 80].map(pane))
  draw()
  const layer = canvas.nextElementSibling as HTMLCanvasElement
  const first = centres(pixels(layer))
  colours.fill('#000000')
  draw()
  const history = centres(pixels(layer))
  editorPanes(renderer, null)
  live.cards.configure([])
  colours.splice(0, 3, '#ff0000', '#00ff00', '#0000ff')
  editorCamera2D(renderer, { position2D: { x: 48, y: 16 }, zoom: 4 })
  const zoom = centres(draw())
  editorCamera2D(renderer, null)
  editorOverlay(renderer, {
    marks: [
      {
        type: 'line',
        from: { x: 0, y: 16 },
        to: { x: 96, y: 16 },
        width: 6,
        layer: 'grid',
        colour: 'white',
        behind: 'onTop',
      },
    ],
  })
  const clean = draw()
  const marks = centres(pixels(layer))
  editorOverlay(renderer, null)
  live.cards.configure([gradeFilter, lcdFilter])
  renderer.shared(stage2D).fit(192, 64)
  draw()
  const sizes = { grid: live.grid, display: [canvas.width / devicePixelRatio, canvas.height / devicePixelRatio] }
  return {
    api: live.cards.owner.gpu.api,
    original,
    neutral,
    graded,
    clean,
    zoom,
    first,
    history,
    marks,
    sizes,
    unchanged: state === hashState(simulation),
  }
}
