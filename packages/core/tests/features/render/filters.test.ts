import { expect, test } from 'bun:test'
import {
  filterAccess,
  filterStep,
  paletteSnapFilter,
  crtFilter,
  lcdFilter,
  gradeFilter,
  filterSteps,
} from '../../../src/render.ts'
import {
  createSimulationHost,
  createEngine,
  openRenderer,
  editorPanes,
  type Renderer,
  type ViewPane,
} from '../../../src/index.ts'

test('screen filters respect the two access settings independently', () => {
  const motion = { lessMotion: true, lessFlashing: false }
  const flashing = { lessMotion: false, lessFlashing: true }
  expect(crtFilter.safe!({ warp: 0.04, mask: 0.2 }, motion)).toEqual({ warp: 0, mask: 0.2 })
  expect(crtFilter.safe!({ warp: 0.04 }, flashing)).toEqual({ warp: 0.04, scanlines: 0, mask: 0, glow: 0 })
  expect(lcdFilter.safe!({ grid: 0.2 }, motion)).toEqual({ grid: 0.2, persistence: 0 })
  expect(lcdFilter.safe!({}, flashing)).toEqual({ grid: 0, mask: 0, persistence: 0 })
  expect(gradeFilter.safe!({ grain: 0.4 }, motion)).toEqual({ grain: 0 })
})
test('each filter chooses its own program features from the initial access and settings', () => {
  const access = { lessMotion: false, lessFlashing: false, paletteTable: 64 } as const
  const settings = { sharpness: 0.5, deband: true }
  expect(filterStep({ id: 'grade', filter: gradeFilter, settings }).features).toEqual(['SHARPEN', 'DEBAND'])
  const custom: typeof gradeFilter = {
    ...gradeFilter,
    name: 'custom',
    features: (_settings, choice) => (choice.paletteTable === 64 ? ['DEBAND'] : []),
  }
  expect(filterStep({ id: 'copy', filter: custom, settings }, undefined, access).features).toEqual(['DEBAND'])
})

test('enabled filters run in list order inside each space', () => {
  const registry = [crtFilter, lcdFilter, gradeFilter]
  const entries = ['lcd', 'crt', 'grade', 'unused'].map((name) => ({
    id: name,
    name,
    on: name !== 'unused',
    settings: {},
  }))
  expect(filterSteps(registry, entries).map((step) => step.id)).toEqual(['grade', 'lcd', 'crt'])
  expect(() => filterSteps([], entries)).toThrow('lcd')
  expect(() => filterSteps(registry, [{ id: 'x', name: 'crt', settings: { mask: 5 }, on: true }])).toThrow()
})
test('pixel cannot be registered and never runs or changes the order of other filters', () => {
  expect(() => filterSteps([{ ...crtFilter, name: 'pixel' }], [])).toThrow('"pixel" is a reserved filter name.')
  const registry = [gradeFilter, paletteSnapFilter, crtFilter]
  for (const first of registry) {
    for (const second of registry.filter((filter) => filter !== first)) {
      const third = registry.find((filter) => filter !== first && filter !== second)!
      const order = [first.name, second.name, third.name]
      const entries = [first.name, 'pixel', second.name, third.name].map((name) => ({
        id: name,
        name,
        on: true,
        settings: name === 'paletteSnap' ? { palette: 'dawn' } : {},
      }))
      const scene = registry.map((filter) => ({ ...filter, space: 'scene' as const }))
      expect(filterSteps(scene, entries).map((step) => step.id)).toEqual(order)
      expect(filterSteps(registry, entries).map((step) => step.id)).toEqual([
        ...order.filter((name) => name !== 'crt'),
        'crt',
      ])
    }
  }
})
test('a renderer accepts at most three distinct pane ids', () => {
  const pane: ViewPane = {
    id: 'main',
    area: { top: 0, left: 0, width: 50, height: 20 },
    view: { type: 'game' },
    show: [],
    framesPerSecond: 30,
    resolution: 1,
  }
  const renderer = {} as Renderer
  expect(() => editorPanes(renderer, [pane, pane])).toThrow()
  expect(() =>
    editorPanes(renderer, [pane, { ...pane, id: 'one' }, { ...pane, id: 'two' }, { ...pane, id: 'three' }]),
  ).toThrow()
  expect(() => editorPanes(renderer, [{ ...pane, resolution: 0.1 }])).toThrow()
})

test('safe receives every default and current choice before drawing a filter', async () => {
  const flags = [
    { id: 'sky', label: 'sky', default: false },
    { id: 'score:stars', label: 'stars', default: true },
  ]
  const { plan } = await createEngine()
    .add({ name: 'sky', presentationFlags: flags, build() {} })
    .build()
  using host = createSimulationHost()
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement, host })
  const calls: unknown[] = []
  const step = filterStep({
    id: 'ink',
    settings: {},
    filter: {
      ...crtFilter,
      safe(settings, access) {
        calls.push(access.flags)
        return settings
      },
    },
  })
  const draw = () =>
    step.update(
      { texture: {}, description: { width: 8, height: 8 } } as Parameters<typeof step.update>[0],
      undefined,
      { width: 8, height: 8, milliseconds: 0, tick: 0, tickProgress: 0 },
      filterAccess(renderer),
    )
  draw()
  renderer.host!.flags = { sky: true }
  draw()
  expect(calls).toEqual([
    { sky: false, 'score:stars': true },
    { sky: true, 'score:stars': true },
  ])
})
