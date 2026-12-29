import { expect, test } from 'bun:test'
import type { KeyValue } from '@automataframework/core'
import { createSettings } from '../../../src/settings/settings.ts'
import { createSafeStart } from '../../../src/startup/safe-start.ts'

const mark = 'automata:game:start'
const key = 'automata:game:settings'
const reading = {
  language: 'es',
  textSize: 2,
  contrast: 1,
  motion: 2,
  palette: 3,
  readableFont: true,
  narrate: true,
} as const
const stored = JSON.stringify({ ...reading, music: 5, flashSeen: true, bindings: [{ keys: {} }] }, null, 2)
const saves = { 'automata:game:save:1': 'one', 'automata:game:save:auto': 'two' }

function visit(found?: string, settings = stored) {
  const data = new Map(Object.entries({ ...saves, [key]: settings }))
  if (found) data.set(mark, found)
  const reads: string[] = []
  const writes: string[] = []
  const store: KeyValue = {
    get(name) {
      reads.push(name)
      return data.get(name) ?? null
    },
    set(name, value) {
      writes.push(name)
      data.set(name, value)
    },
    remove(name) {
      writes.push(name)
      data.delete(name)
    },
  }
  let reloads = 0
  let frame: () => void
  const events = new Map<string, () => void>()
  const listen = (name: string) => (run: () => void) => {
    events.set(name, run)
    return () => events.delete(name)
  }
  const safe = createSafeStart({
    events: new EventTarget(),
    lifecycle: { onPause: listen('pause'), onResume: listen('resume') },
    frame: (run) => void (frame = run),
    reload: () => reloads++,
  })
  return {
    safe,
    data,
    reads,
    writes,
    store,
    open: () => safe.open(store, 'game'),
    needed: () => safe.step(async () => 'again').needed(),
    guard: () => safe.guarded(() => {}),
    frame: () => frame(),
    reloads: () => reloads,
    leave: () => events.get('pause')?.(),
    hide(value: boolean) {
      events.get(value ? 'pause' : 'resume')?.()
    },
  }
}

test('1: a start that drew its first screen cannot be marked by a later error', () => {
  const game = visit()
  game.safe.failed()
  expect(game.writes).toEqual([])
  expect(game.open()).toBe(game.store)
  expect(game.data.get(mark)).toBe('starting')
  expect(game.needed()).toBe(false)
  game.guard()
  expect(game.data.has(mark)).toBe(false)
  game.safe.shown()
  game.frame()
  game.safe.failed()
  expect(game.writes).toEqual([mark, mark])
})

test('2: rejection during loading survives leaving, and a guarded error before the frame marks the start again', () => {
  const loading = visit()
  loading.open()
  loading.safe.failed()
  loading.leave()
  expect(loading.data.get(mark)).toBe('starting')
  const game = visit()
  game.open()
  let seen: unknown
  const show = game.safe.guarded((error) => {
    seen = error
  })
  game.safe.shown()
  show('first frame')
  game.frame()
  expect(seen).toBe('first frame')
  expect(game.data.get(mark)).toBe('starting')
})

for (const found of [undefined, 'starting', 'recovering'])
  test(`3: leaving restores ${found ?? 'no mark'} until the guard takes over`, () => {
    const game = visit(found)
    game.open()
    game.hide(true)
    expect(game.data.get(mark)).toBe(found)
    game.hide(false)
    expect(game.data.get(mark)).toBe(found ? 'recovering' : 'starting')
    game.leave()
    expect(game.data.get(mark)).toBe(found)
    game.guard()
    const count = game.writes.length
    game.hide(true)
    game.hide(false)
    game.leave()
    expect(game.writes).toHaveLength(count)
  })

for (const phase of ['loading', 'guarded']) {
  test(`a failure after leaving during ${phase} keeps the previous mark until resume`, () => {
    for (const found of [undefined, 'starting', 'recovering']) {
      const game = visit(found)
      game.open()
      if (phase === 'guarded') game.guard()
      game.leave()
      const count = game.writes.length
      game.safe.failed()
      expect(game.writes).toHaveLength(count)
      expect(game.data.get(mark)).toBe(found)
      game.hide(false)
      expect(game.data.get(mark)).toBe(found ? 'recovering' : 'starting')
      game.leave()
      expect(game.writes).toHaveLength(count + 1)
      expect(game.data.get(mark)).toBe(found ? 'recovering' : 'starting')
    }
  })
}

test('a first frame clears a failure queued while the page was hidden', () => {
  const game = visit()
  game.open()
  game.guard()
  game.safe.shown()
  game.leave()
  game.safe.failed()
  game.frame()
  game.hide(false)
  expect(game.data.has(mark)).toBe(false)
})

const preferences = (store: KeyValue) =>
  createSettings(store, 'game', ['en', 'es'], { languages: ['en'], fontPx: 16, lessMotion: false, moreContrast: false })

test('4: recovery keeps only the reading settings and changes them only in memory', () => {
  const game = visit('starting')
  const memory = game.open()
  expect(game.needed()).toBe(true)
  expect(game.data.get(mark)).toBe('recovering')
  const settings = preferences(memory)
  expect(settings.all()).toEqual({ ...settings.starting(), ...reading, narrateGame: true })
  settings.set('music', 20)
  expect(preferences(memory).get('music')).toBe(20)
  expect(game.data.get(key)).toBe(stored)
  expect(game.reads).toEqual([mark, key])
  game.guard()
  expect(game.data.get(mark)).toBe('starting')
  game.safe.failed()
  expect(game.data.get(mark)).toBe('recovering')
})

test('4: a second recovery skips even reading settings and invalid text gives first-visit values', () => {
  for (const [found, text] of [
    ['recovering', stored],
    ['starting', 'not JSON'],
    ['starting', '{"textSize":"big"}'],
  ] as const) {
    const game = visit(found, text)
    const settings = preferences(game.open())
    expect(settings.all()).toEqual(settings.starting())
    expect(game.data.get(mark)).toBe('recovering')
    game.guard()
    expect(game.data.get(mark)).toBe(found)
    expect(game.reads).toEqual(found === 'recovering' ? [mark] : [mark, key])
  }
})

for (const answer of ['defaults', 'again'])
  test(`5: ${answer} reloads once, leaves saves untouched and never advances to another step`, async () => {
    const game = visit('starting')
    game.open()
    game.guard()
    const step = game.safe.step(async (dialog) => {
      expect(dialog).toEqual({
        title: 'safeStart',
        body: 'safeStartBody',
        buttons: [
          { id: 'defaults', label: 'safeStartDefaults', main: true },
          { id: 'again', label: 'safeStartAgain' },
        ],
        safe: 'again',
        full: true,
      })
      return answer
    })
    const result = step.run()
    await Promise.resolve()
    expect(await Promise.race([result, Promise.resolve('waiting')])).toBe('waiting')
    expect(game.reloads()).toBe(1)
    expect(Object.fromEntries(game.data)).toEqual(answer === 'again' ? { ...saves, [key]: stored } : saves)
    expect(game.reads).toEqual([mark, key])
    game.leave()
    game.safe.failed()
    expect(game.writes).toEqual(answer === 'again' ? [mark, mark, mark] : [mark, mark, key, mark])
  })

for (const method of ['get', 'set', 'remove'] as const)
  test(`6: refused ${method} never breaks an ordinary start`, () => {
    const game = visit(method === 'remove' ? undefined : 'starting')
    game.store[method] = () => {
      throw new Error('refused')
    }
    expect(game.open()).toBe(game.store)
    expect(game.needed()).toBe(false)
    game.guard()
    game.safe.failed()
  })
