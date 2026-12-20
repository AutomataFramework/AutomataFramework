import { expect, test } from 'bun:test'
import { type Flow, flowSchema } from '../../../src/features/formats/formats.ts'
import { createFlow, flowProblems } from '../../../src/features/flow/flow.ts'

const flow: Flow = flowSchema.parse({
  format: 1,
  id: 'flow',
  kind: 'flow',
  start: 'splash',
  screens: {
    splash: { screen: 'splash', on: { skip: 'menu', timeout: 'menu' } },
    menu: { screen: 'menu', on: { 'new-game': 'play', continue: 'play', settings: 'settings' } },
    play: { hud: 'hud', on: { pause: 'pause', win: 'win' } },
    pause: {
      screen: 'pause',
      on: { resume: 'play', back: 'play', 'main-menu': { ask: 'askMainMenu', yes: 'menu' } },
    },
    settings: { screen: 'settings', on: {} },
    win: { screen: 'win', on: { retry: 'play' } },
  },
})

test('the splash goes to the menu on skip, and the menu to the game', () => {
  const machine = createFlow(flow)
  expect(machine.place().screen).toBe('splash')
  expect(machine.send('skip')).toBe(true)
  expect(machine.place().screen).toBe('menu')
  machine.send('new-game')
  expect(machine.place().hud).toBe('hud')
})

test('Back goes to where the player came from, and an event the state does not handle changes nothing', () => {
  const machine = createFlow(flow)
  machine.send('skip')
  machine.send('settings')
  expect(machine.send('win')).toBe(false)
  expect(machine.send('back')).toBe(true)
  expect(machine.place().screen).toBe('menu')
  expect(createFlow(flow).send('back')).toBe(false)
})

test('Main menu from the pause screen asks first: Stay keeps the game, Yes leaves it', () => {
  const machine = createFlow(flow)
  machine.send('skip')
  machine.send('new-game')
  machine.send('pause')
  machine.send('main-menu')
  expect(machine.place()).toMatchObject({ at: 'pause', asking: 'askMainMenu' })
  machine.send('ask-no')
  expect(machine.place()).toMatchObject({ at: 'pause', asking: undefined })
  machine.send('main-menu')
  machine.send('ask-yes')
  expect(machine.place().screen).toBe('menu')
})

test('start: play skips the splash and the menu', () => {
  expect(createFlow(flow, { startPlaying: true }).place().hud).toBe('hud')
})

test('a saved game can be continued: play() goes straight to the game', () => {
  const machine = createFlow(flow)
  expect(machine.play()).toBe(true)
  expect(machine.place().at).toBe('play')
})

test('a flow that points at a screen, hud or state it does not have says so in plain words', () => {
  const bad = flowSchema.parse({
    format: 1,
    id: 'flow',
    kind: 'flow',
    start: 'nowhere',
    screens: { a: { screen: 'gone', on: { go: 'missing' } }, b: { screen: 'x', hud: 'y', on: {} } },
  })
  const problems = flowProblems(bad, new Set(['x']), new Set())
  const text = problems.map((p) => p.message).join('\n')
  expect(text).toContain('starts at "nowhere"')
  expect(text).toContain('screen "gone"')
  expect(text).toContain('goes to "missing"')
  expect(text).toContain('must show a screen or play the game, not both')
  expect(flowProblems(flow, new Set(['splash', 'menu', 'pause', 'settings', 'win']), new Set(['hud']))).toEqual([])
})

const withNext = (on: Record<string, string>) =>
  flowSchema.parse({
    format: 1,
    id: 'flow',
    kind: 'flow',
    start: 'menu',
    screens: { menu: { screen: 'menu', on: {} }, play: { hud: 'hud', on: {} }, next: { screen: 'next-episode', on } },
  })

test('the next-episode screen needs an episodes file, and says where both of its buttons go', () => {
  const good = withNext({ 'next-episode': 'play', 'main-menu': 'menu' })
  expect(flowProblems(good, new Set(['menu']), new Set(['hud']), true)).toEqual([])
  expect(flowProblems(good, new Set(['menu']), new Set(['hud'])).map((p) => p.message)).toEqual([
    '"next" shows the next-episode screen, but no episodes file is listed.',
  ])
  expect(flowProblems(withNext({ 'next-episode': 'play' }), new Set(['menu']), new Set(['hud']), true)).toEqual([
    {
      name: 'next',
      message: '"next" shows the next-episode screen but does not say where "main-menu" goes.',
      fix: 'Add "main-menu" to its "on".',
    },
  ])
})

// I5: a HUD is optional. The flow marks the state that plays the game with "play": true.
const noHud: Flow = flowSchema.parse({
  format: 1,
  id: 'flow',
  kind: 'flow',
  start: 'menu',
  screens: {
    menu: { screen: 'menu', on: { 'new-game': 'play' } },
    play: { play: true, on: { pause: 'pause' } },
    pause: { screen: 'pause', on: { resume: 'play' } },
  },
})

test('a state with "play": true and no hud plays the game, and start: play goes straight to it', () => {
  const machine = createFlow(noHud)
  machine.send('new-game')
  expect(machine.place()).toMatchObject({ at: 'play', play: true, hud: undefined, screen: undefined })
  expect(createFlow(noHud, { startPlaying: true }).place()).toMatchObject({ at: 'play', play: true })
  expect(machine.send('pause')).toBe(true)
  expect(machine.place().play).toBe(false)
  expect(machine.play()).toBe(true)
  expect(machine.place().at).toBe('play')
})

test('a flow that names a hud on play still plays, and the play state is found by its hud', () => {
  const machine = createFlow(flow, { startPlaying: true })
  expect(machine.place()).toMatchObject({ at: 'play', play: true, hud: 'hud' })
  expect(flowProblems(noHud, new Set(['menu', 'pause']), new Set())).toEqual([])
})

test('a state that both plays and shows a screen, or does neither, says so in plain words', () => {
  const both = flowSchema.parse({
    ...noHud,
    screens: { ...noHud.screens, play: { play: true, screen: 'menu', on: {} } },
  })
  const neither = flowSchema.parse({ ...noHud, screens: { ...noHud.screens, play: { on: {} } } })
  expect(flowProblems(both, new Set(['menu', 'pause']), new Set()).map((p) => p.message)).toEqual([
    '"play" must show a screen or play the game, not both.',
  ])
  expect(flowProblems(neither, new Set(['menu', 'pause']), new Set()).map((p) => p.message)).toEqual([
    '"play" must show a screen or play the game.',
  ])
})

test('depth: the steps Back would undo, leaving out a splash that moves on by itself, and counting a question', () => {
  const machine = createFlow(flow)
  expect(machine.depth()).toBe(0)
  machine.send('skip')
  expect(machine.depth()).toBe(0)
  machine.send('settings')
  expect(machine.depth()).toBe(1)
  machine.send('back')
  machine.send('new-game')
  expect(machine.depth()).toBe(1)
  machine.send('pause')
  expect(machine.depth()).toBe(2)
  machine.send('main-menu')
  expect(machine.depth()).toBe(3)
  machine.send('ask-yes')
  expect(machine.depth()).toBe(0)
})

const withSplash = (splash: object): Flow => flowSchema.parse({ ...flow, screens: { ...flow.screens, splash } })

test('a splash that holds before it may be skipped needs a time to move on, later than the hold', () => {
  const screens = new Set(['splash', 'menu', 'pause', 'settings', 'win'])
  const huds = new Set(['hud'])
  const on = { skip: 'menu', timeout: 'menu' }
  expect(flowProblems(withSplash({ screen: 'splash', after: 4000, skipAfter: 2000, on }), screens, huds)).toEqual([])
  const problems = (splash: object): string[] =>
    flowProblems(withSplash(splash), screens, huds).map((problem) => `${problem.message} ${problem.fix}`)
  expect(problems({ screen: 'splash', skipAfter: 2000, on })).toEqual([
    '"splash" holds its skip for 2000 ms but never moves on by itself. Give it an "after" later than its "skipAfter".',
  ])
  for (const after of [2000, 1500])
    expect(problems({ screen: 'splash', after, skipAfter: 2000, on })).toEqual([
      `"splash" holds its skip for 2000 ms but moves on by itself at ${after} ms. Give it an "after" later than its "skipAfter".`,
    ])
})

test('the flow gives the place its hold before a skip', () => {
  const timed = flowSchema.parse({
    ...flow,
    screens: { ...flow.screens, splash: { screen: 'splash', after: 4000, skipAfter: 2000, on: { skip: 'menu' } } },
  })
  expect(createFlow(timed).place()).toMatchObject({ after: 4000, skipAfter: 2000 })
  expect(createFlow(flow).place().skipAfter).toBeUndefined()
})

test('player limits default to one and reject fractions, reversed limits and out of range counts', () => {
  expect(createFlow(flow).players).toEqual({ least: 1, most: 1 })
  for (const [least, most] of [
    [0, 1],
    [1, 5],
    [2, 1],
    [1.1, 2],
    [1, 2.5],
    [1, 0],
    [5, 5],
  ]) {
    expect(flowSchema.safeParse({ ...flow, players: { least, most } }).success).toBe(false)
  }
  for (const players of [
    { least: 1, most: 1 },
    { least: 1, most: 4 },
    { least: 4, most: 4 },
  ])
    expect(createFlow(flowSchema.parse({ ...flow, players })).players).toEqual(players)
})

test('multiplayer requires the built-in join screen and both exits', () => {
  const many = { ...flow, players: { least: 2, most: 4 } }
  const screens = new Set(['splash', 'menu', 'pause', 'settings', 'win'])
  const problems = (value: Flow) => flowProblems(value, screens, new Set(['hud']))
  expect(problems(many)[0]?.fix).toContain('join')
  const withJoin = (on: Record<string, string>) => ({
    ...many,
    screens: { ...many.screens, lobby: { screen: 'join', on } },
  })
  expect(problems(withJoin({})).map((problem) => problem.fix)).toEqual([
    'Add "start" to its "on".',
    'Add "back" to its "on".',
  ])
  expect(problems(withJoin({ start: 'play', back: 'menu' }))).toEqual([])
})

test('New Game+ needs a destination and no screen file', () => {
  const cycleFlow = withNext({})
  cycleFlow.screens.plus = { screen: 'new-game-plus', on: {} }
  delete cycleFlow.screens.next
  const problems = () => flowProblems(cycleFlow, new Set(['menu']), new Set(['hud']))
  expect(problems()).toEqual([
    {
      name: 'plus',
      message: '"plus" shows the new-game-plus screen but does not say where "new-game-plus" goes.',
      fix: 'Add "new-game-plus" to its "on", with the state that plays.',
    },
  ])
  cycleFlow.screens.plus.on['new-game-plus'] = 'play'
  expect(problems()).toEqual([])
})
