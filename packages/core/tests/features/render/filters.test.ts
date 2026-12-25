import { expect, test } from 'bun:test'
import { crtFilter, lcdFilter, gradeFilter, filterSteps } from '../../../src/render.ts'
import { editorPanes, type Renderer, type ViewPane } from '../../../src/index.ts'

test('screen filters respect the two access settings independently', () => {
  const motion = { lessMotion: true, lessFlashing: false }
  const flashing = { lessMotion: false, lessFlashing: true }
  expect(crtFilter.safe!({ warp: 0.04, mask: 0.2 }, motion)).toEqual({ warp: 0, mask: 0.2 })
  expect(crtFilter.safe!({ warp: 0.04 }, flashing)).toEqual({ warp: 0.04, scanlines: 0, mask: 0, glow: 0 })
  expect(lcdFilter.safe!({ grid: 0.2 }, motion)).toEqual({ grid: 0.2, persistence: 0 })
  expect(lcdFilter.safe!({}, flashing)).toEqual({ grid: 0, mask: 0, persistence: 0 })
  expect(gradeFilter.safe!({ grain: 0.4 }, motion)).toEqual({ grain: 0 })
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
