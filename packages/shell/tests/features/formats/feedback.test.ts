import { type ContentKind, contentValue, loadGame } from '@automataframework/core'
import { expect, test } from 'bun:test'
import {
  type Screen,
  type Flow,
  type Hud,
  type Theme,
  flowSchema,
  formatKinds,
  hudKind,
  hudSchema,
  screenSchema,
  sliderRanges,
  themeSchema,
} from '../../../src/formats/screen-schemas.ts'

test('the optional feedback fields survive parsing, with scrolling only for credits', () => {
  const screen: Screen = {
    format: 2,
    id: 'options',
    kind: 'screen',
    items: [
      { id: 'deaths', type: 'text', words: 'deaths', shows: { count: 'game.life.deaths' } },
      { id: 'credits', type: 'list', from: 'credits', scrolls: true },
      { type: 'switch', id: 'flash', setting: 'hitFlash', label: 'flash', padLabel: 'pad' },
      { type: 'slider', id: 'shake', setting: 'shakeStrength', label: 'shake' },
      { type: 'slider', id: 'rumble', setting: 'rumbleStrength', label: 'rumble' },
    ],
  }
  expect(contentValue(formatKinds['screen'] as ContentKind, screen)).toEqual(screen)
  expect(
    screenSchema.safeParse({ ...screen, items: [{ id: 'saves', type: 'list', from: 'saves', scrolls: true }] }).success,
  ).toBe(false)
  expect(sliderRanges.shakeStrength).toEqual({ lowest: 0, highest: 200, step: 10, percent: true })
  expect(sliderRanges.rumbleStrength).toEqual({ lowest: 0, highest: 100, step: 10, percent: true })
})

test('bars accept a maximum or path, play can count down and palettes keep status colours', () => {
  const bar = { type: 'bar', shows: 'game.now', label: 'health', where: 'top', temporary: true } as const
  const hud = {
    format: 2,
    id: 'health',
    kind: 'hud',
    items: [
      { id: 'ten', ...bar, of: 10 },
      { id: 'most', ...bar, of: 'game.most' },
    ],
  } satisfies Hud
  expect(contentValue(hudKind(hudSchema), hud)).toEqual(hud)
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

test('a theme accepts a generic family but checks custom font assets', async () => {
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    assets: [],
    content: [{ id: 'theme', kind: 'theme', path: 'config/theme.json' }],
  }
  function loadTheme(title: string) {
    const theme = { format: 1, id: 'theme', kind: 'theme', fonts: { title } }
    return loadGame(async (path) => JSON.stringify(path === 'automata.json' ? manifest : theme), undefined, {
      kinds: formatKinds,
    })
  }
  expect((await loadTheme('monospace')).ok).toBe(true)
  const missing = await loadTheme('missing-font')
  if (missing.ok) throw new Error('An unlisted font should not load')
  expect(missing.problems.map((problem) => problem.message)).toEqual(['No font asset named "missing-font" is listed.'])
})

test('A-31c slices use whole picture edges and a positive whole scale', () => {
  const edges = { top: 1, right: 2, bottom: 3, left: 4 }
  const slice = { picture: 'frame', edges, fill: 'repeat' as const, scale: 2, states: { focus: 'outline' } }
  const theme: Theme = { kind: 'theme', id: 'theme', format: 1, skins: { panel: slice } }
  expect(themeSchema.parse(theme)).toEqual(theme)
  for (const invalid of [
    { scale: 0 },
    { scale: 1.5 },
    { edges: { ...edges, right: -1 } },
    { edges: { ...edges, bottom: 1.5 } },
    { fill: 'tile' },
  ])
    expect(themeSchema.safeParse({ ...theme, skins: { panel: { ...slice, ...invalid } } }).success).toBe(false)
})
