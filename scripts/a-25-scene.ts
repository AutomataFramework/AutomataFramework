import {
  createSimulation,
  defineGame,
  drawFrame,
  engineFor,
  openRenderer,
  type Renderer,
  type Manifest,
} from '@automataframework/core'
import { crtFilter, lcdFilter } from '@automataframework/core/render'
import { module2D, clear2D, drawRect2D, drawCircle2D } from '@automataframework/2d'
import { module3D, plainLook3D, render3D, clear3D, camera3D, drawBox3D, drawCapsule3D } from '@automataframework/3d'

function harbour(renderer: Renderer) {
  const scale = Math.min(innerWidth / 164, innerHeight / 220) * devicePixelRatio
  const across = (x: number) => Math.round((x - 160) * scale + (innerWidth * devicePixelRatio) / 2)
  const down = (y: number) => Math.round((y - 108) * scale + (innerHeight * devicePixelRatio) / 2)
  const rect = (x: number, y: number, w: number, h: number, colour: string) =>
    drawRect2D(renderer, across(x), down(y), across(x + w) - across(x), down(y + h) - down(y), colour)
  const dark = '#101632',
    coral = '#ff7158',
    gold = '#ffd679',
    cream = '#fff2ca'
  clear2D(renderer, dark)
  const sky = ['#191941', '#29235c', '#413276', '#6f4889', '#b65981', '#ef786a', '#ffac6c']
  sky.forEach((colour, index) => rect(-450, -180 + index * 46, 1200, 47, colour))
  for (let i = 1; i < 95; i++) rect(((i * 97) % 670) - 175, ((i * 71) % 210) - 165, i % 3 === 0 ? 2 : 1, 1, cream)
  drawCircle2D(renderer, across(193), down(75), 41 * scale, gold)
  for (let i = 0; i < 9; i++) rect(146, 77 + i * 5, 92, 1 + i * 0.24, sky[5 + Number(i > 3)]!)
  for (let i = 0; i < 60; i++) {
    const h = 8 + ((i * 37) % 46)
    rect(i * 13 - 218, 140 - h, 14, h, '#504782')
    rect(i * 17 - 318, 144 - h / 2, 17, h, dark)
  }
  rect(-450, 141, 1200, 400, '#292654')
  for (let i = 0; i < 350; i++) {
    const y = 142 + ((i * 41) % 260)
    const x = ((i * 107) % 780) - 230
    rect(
      x,
      y,
      4 + (i % 19),
      1 + (i % 2),
      Math.abs(x - 185) < 28 + (y - 141) / 5 ? (i % 2 ? gold : coral) : i % 3 ? '#44407a' : '#7670a7',
    )
  }
  for (let i = 0; i < 24; i++) rect(74 + i * 5, 138 - Math.sin(i * 0.14) * 16, 6, 13 + (i % 8), dark)
  for (let i = 0; i < 6; i++) {
    const half = 9 + i * 0.8
    rect(129 - half, 54 + i * 12, 2 * half, 12, i % 2 ? coral : cream)
    rect(129 + half - 5, 54 + i * 12, 5, 12, i % 2 ? '#af3b55' : '#cfa8ad')
    if (i % 2 === 0) rect(126, 57 + i * 12, 4, 6, dark)
  }
  rect(113, 50, 32, 5, dark)
  rect(119, 35, 20, 15, dark)
  rect(121, 37, 16, 12, gold)
  rect(126, 37, 5, 12, cream)
  for (let i = 0; i < 6; i++) rect(126 - i * 2, 23 + i * 2, 6 + i * 4, 2, dark)
  rect(128, 13, 2, 11, dark)
  rect(130, 13, 12, 5, coral)
  for (const x of [82, 154, 225]) rect(x, 186, 6, 60, dark)
  rect(35, 202, 218, 9, dark)
}
function island(renderer: Renderer) {
  clear3D(renderer, '#284374')
  camera3D(renderer, {
    position3D: { x: 7, y: 6.3, z: 11 },
    target3D: { x: 0, y: 1.8, z: 0 },
    fieldOfView: innerWidth < innerHeight ? 60 : 40,
  })
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) =>
    drawBox3D(renderer, { position3D: { x, y, z }, scale3D: { x: w, y: h, z: d }, color })
  const cream = '#fff0bf',
    red = '#ed5145',
    dark = '#24304e'
  box(0, -0.75, 0, 120, 0.5, 120, '#1489a5')
  for (let i = 0; i < 105; i++)
    box(
      ((i * 13) % 37) - 18,
      -0.49,
      ((i * 17) % 29) - 14,
      0.3 + (i % 6) * 0.18,
      0.04,
      0.1,
      i % 2 ? '#58bfc9' : '#297ca6',
    )
  box(0, -0.25, 0, 5, 0.85, 4, dark)
  box(0, 0.2, 0, 4.9, 0.22, 3.9, '#6ec58e')
  for (let i = 0; i < 5; i++)
    box(-0.65, 0.68 + i * 0.74, -0.35, 1.65 - i * 0.12, 0.74, 1.65 - i * 0.12, i % 2 ? red : cream)
  box(-0.65, 4.07, -0.35, 1.73, 0.16, 1.73, dark)
  box(-0.65, 4.54, -0.35, 1.1, 0.78, 1.1, '#ffcd55')
  for (const x of [-1.2, -0.1]) for (const z of [-0.9, 0.2]) box(x, 4.54, z, 0.1, 0.82, 0.1, dark)
  for (let i = 0; i < 4; i++) box(-0.65, 4.98 + i * 0.16, -0.35, 1.7 - i * 0.42, 0.16, 1.7 - i * 0.42, red)
  box(-0.65, 5.92, -0.35, 0.055, 0.78, 0.055, dark)
  box(-0.24, 6.1, -0.35, 0.8, 0.38, 0.06, red)
  box(-0.65, 0.85, 0.49, 0.64, 1.1, 0.1, dark)
  for (const y of [2.15, 3.58]) box(-0.65, y, 0.52 - y * 0.08, 0.32, 0.44, 0.2, dark)
  for (const [x, z] of [
    [1.4, -0.8],
    [1.85, 0.16],
    [-1.8, 0.94],
  ] as const) {
    box(x, 0.66, z, 0.16, 0.72, 0.16, dark)
    drawCapsule3D(renderer, { position3D: { x, y: 1.42, z }, scale3D: { x: 0.8, y: 0.95, z: 0.8 }, color: '#209379' })
  }
  for (let i = 0; i < 10; i++) box(0.72, 0.14, 1.9 + i * 0.26, 1.25, 0.14, 0.23, '#ec9b5d')
  for (const x of [0.12, 1.32]) for (const z of [2, 4.2]) box(x, -0.04, z, 0.15, 1.48, 0.15, dark)
}
export async function still(dimension: string, name: string) {
  const flat = dimension === '2d'
  const filters = [crtFilter, lcdFilter].filter((filter) => filter.name === name)
  const game = defineGame({
    modules: [flat ? module2D({ filters }) : module3D({ looks: [plainLook3D()], filters })],
    start: () => ({}),
    systems: { onPrepare: [(_, renderer) => (flat ? harbour(renderer) : island(renderer))] },
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  const canvas = document.createElement('canvas')
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100vw', height: '100vh' })
  document.body.append(canvas)
  const density = flat ? devicePixelRatio : 1
  const manifest: Manifest = {
    id: 'harbour',
    format: 1,
    name: 'Harbour',
    start: 'play',
    size: [innerWidth * density, innerHeight * density],
    content: [],
    assets: [],
    languages: ['en'],
  }
  const renderer = await openRenderer(plan, { canvas, parent: document.body, manifest, read: async () => new Blob() })
  const simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  if (!flat) {
    const stage = renderer.shared(render3D)
    stage.setLook({
      filters: filters.map((filter) => ({ id: filter.name, name: filter.name, settings: {}, on: true })),
    })
  }

  drawFrame(simulation, renderer, 0)
  Object.assign(window, { __automata: { ready: true, state: () => ({ tick: 0 }) } })
}
