import { expect, test } from 'bun:test'
import {
  type Screen,
  type Flow,
  type Hud,
  type Theme,
  flowSchema,
  hudSchema,
  screenSchema,
  sliderRanges,
  themeSchema,
} from '../../../src/features/formats/formats.ts'

test('the optional feedback fields survive parsing, with scrolling only for credits', () => {
  const screen: Screen = {
    format: 1,
    id: 'options',
    kind: 'screen',
    items: [
      { type: 'text', words: 'deaths', shows: { count: 'game.life.deaths' } },
      { type: 'list', from: 'credits', scrolls: true },
      { type: 'switch', id: 'flash', setting: 'hitFlash', label: 'flash', padLabel: 'pad' },
      { type: 'slider', id: 'shake', setting: 'shakeStrength', label: 'shake' },
      { type: 'slider', id: 'rumble', setting: 'rumbleStrength', label: 'rumble' },
    ],
  }
  expect(screenSchema.parse(screen)).toEqual(screen)
  expect(screenSchema.safeParse({ ...screen, items: [{ type: 'list', from: 'saves', scrolls: true }] }).success).toBe(
    false,
  )
  expect(sliderRanges.shakeStrength).toEqual({ lowest: 0, highest: 200, step: 10, percent: true })
  expect(sliderRanges.rumbleStrength).toEqual({ lowest: 0, highest: 100, step: 10, percent: true })
})

test('bars accept a maximum or path, play can count down and palettes keep status colours', () => {
  const bar = { type: 'bar', shows: 'game.now', label: 'health', where: 'top', temporary: true } as const
  const hud = {
    format: 1,
    id: 'health',
    kind: 'hud',
    items: [
      { ...bar, of: 10 },
      { ...bar, of: 'game.most' },
    ],
  } satisfies Hud
  expect(hudSchema.parse(hud)).toEqual(hud)
  const flow: Flow = {
    format: 1,
    id: 'flow',
    kind: 'flow',
    start: 'play',
    screens: { play: { play: true, resumeCount: true, on: {} } },
  }
  expect(flowSchema.parse(flow)).toEqual(flow)
  expect(
    flowSchema.safeParse({ ...flow, screens: { menu: { screen: 'menu', resumeCount: true, on: {} } } }).success,
  ).toBe(false)
  const colours = { good: '#008800', warn: '#ee8800', bad: '#880000' }
  const theme: Theme = { format: 1, id: 'theme', kind: 'theme', colours, palettes: { red: colours } }
  expect(themeSchema.parse(theme)).toEqual(theme)
})
