import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'bun:test'
import { defaults, showNext, shownShare, showClocks, type ShowNow } from '../../../src/features/hud-show/show.ts'

const now: ShowNow = { tick: 12, held: new Set(), events: new Set(), mode: 'dynamic', standing: true }
const closed = { until: 0 }
test('H1: always shows in dynamic mode', () => expect(showNext(defaults.text, closed, now).shown).toBe(true))
test('H1 H8 H9: Always on leaves event overlays and reach buttons alone', () => {
  const always = { ...now, mode: 'always' as const }
  const peek = { ...always, events: new Set(['hud.peek']), standing: false }
  expect(showNext({ on: ['hit'], for: 0.6 }, closed, peek).shown).toBe(false)
  expect(showNext(defaults.bar, closed, always).shown).toBe(true)
  for (const show of [defaults.action, { on: ['notice'], for: 5 }, { on: ['tip'], for: 8 }, { on: ['hit'], for: 0.6 }])
    expect(showNext(show, closed, { ...always, standing: false }).shown).toBe(false)
})
test('H1 H2: holding renews the window and releasing lets it expire', () => {
  const result = showNext(defaults.bar, closed, { ...now, held: new Set(['combat']) })
  expect(result.shown).toBe(true)
  expect(result.clock.until).toBe(192)
  expect(showNext(defaults.bar, result.clock, { ...now, tick: 191 }).shown).toBe(true)
  expect(showNext(defaults.bar, result.clock, { ...now, tick: 192 }).shown).toBe(false)
})
test('H1 H2 H5 H6: events restart the full window deterministically', () => {
  for (const show of [defaults.bar, defaults.goal, defaults.minimap, defaults.badge]) {
    for (const event of [...show.on, 'hud.peek']) {
      const input = { ...now, events: new Set([event]) }
      const result = showNext(show, { until: 60 }, input)
      expect(result).toEqual(showNext(show, { until: 60 }, input))
      expect(result.clock.until).toBe(now.tick + show.for * 60)
    }
  }
})
test('H5 H6 H7 H12: low, player events, change and standing defaults stay independent', () => {
  const draw = showClocks()
  const items = [
    { type: 'bar', player: 0 },
    { type: 'bar', player: 1 },
    { type: 'bar' },
    { type: 'text', show: { on: ['change'] } },
    { type: 'goal' },
    { type: 'minimap' },
    { type: 'minimap', show: { when: ['always'] } },
    { type: 'badge' },
    { type: 'action' },
    { type: 'icon' },
    { type: 'count' },
    { type: 'text' },
  ] satisfies Parameters<typeof draw>[0]
  const values = ['0.26', '1', '0.25', '0']
  expect(draw(items, values, [], 0, 0, 1)).toEqual([0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 1])
  const changed = ['0.26', '1', '0.25', '1']
  expect(draw(items, changed, [{ type: 'hud', name: 'hit', player: 1 }], 1, 0, 1).slice(0, 4)).toEqual([0, 1, 1, 1])
  expect(draw(items, changed, [], 181, 0, 1).slice(0, 4)).toEqual([0, 0, 1, 0])
  expect(draw(items, changed, [{ type: 'hud', name: 'hud.peek' }], 182, 0, 1)[8]).toBe(0)
  expect(draw(items, changed, [], 600, 1, 1)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1])
})
test('H15: nine ticks in both directions, instant at both reduced motion levels', () => {
  const start = showNext(defaults.bar, closed, { ...now, events: new Set(['hit']) })
  const end = showNext(defaults.bar, start.clock, { ...now, tick: 192 })
  for (let step = 0; step < 9; step++) {
    expect(shownShare(start.clock, true, 12 + step, 0)).toBeCloseTo((step + 1) / 9)
    expect(shownShare(end.clock, false, 192 + step, 0)).toBeCloseTo(1 - (step + 1) / 9)
  }
  for (const motion of [1, 2] as const) {
    expect(shownShare(start.clock, true, 12, motion)).toBe(1)
    expect(shownShare(end.clock, false, 192, motion)).toBe(0)
  }
})

test('a custom rule inherits its extension piece duration', () => {
  const advance = showClocks(new Map([['compass', { show: { on: ['move'], for: 5 } }]]))
  const items = [{ type: 'compass', show: { on: ['turn'] } }]
  expect(advance(items, ['N'], [{ type: 'hud', name: 'move' }], 1, 0, 1)).toEqual([0])
  expect(advance(items, ['N'], [{ type: 'hud', name: 'turn' }], 2, 0, 1)).toEqual([1])
  expect(advance(items, ['N'], [], 301, 0, 1)).toEqual([1])
  expect(advance(items, ['N'], [], 302, 0, 1)).toEqual([0])
})

test('H17: HUD clocks use only shown ticks', () => {
  const folder = new URL('../../../src/features/hud-show/', import.meta.url)
  for (const path of new Bun.Glob('**/*').scanSync(fileURLToPath(folder))) {
    const source = readFileSync(new URL(path, folder), 'utf8')
    expect(source).not.toMatch(/setTimeout|requestAnimationFrame|performance\s*\.\s*now|\btransition\b/)
  }
})

test('H20: restore keeps the fade and drops only windows that ended during the save', () => {
  const draw = showClocks()
  const items = [{ type: 'bar', show: { on: ['hit'], for: 0.5 } }, { type: 'bar' }, { type: 'text' }]
  const values = ['1', '1', '0']
  draw(items, values, [{ type: 'hud', name: 'hit' }], 10, 0, 0)
  const before = draw(items, values, [], 13, 0, 0)
  const kept = draw.windows(13)
  expect(before).toEqual([4 / 9, 4 / 9, 1])
  expect(draw.restore(kept, 13, values, 0)).toEqual(before)
  expect(draw.restore(kept, 40, values, 0)).toEqual([0, 1, 1])
  expect(draw(items, values, [], 41, 0, 0)).toEqual([0, 1, 1])
  expect(draw.restore(kept, 190, values, 0)).toEqual([0, 0, 1])
})
