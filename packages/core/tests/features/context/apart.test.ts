import { expect, test } from 'bun:test'
import { z } from 'zod'
import {
  type Game,
  beforeStep,
  buzz,
  content,
  createContext,
  cue,
  defineKind,
  loadGame,
  newState,
  playBackground,
  playMusic,
  playSound,
  popup,
  provide,
  step,
  stopBackground,
  stopMusic,
  takeBuzzes,
  takePopups,
} from '../../../src/index.ts'
import { takeCues } from '../../../src/browser.ts'
import { takeSounds } from '../../../src/features/audio/queue.ts'

// Two games on one page: each asks for its own sounds, cues, buzzes and pop-ups inside its own context.
const ask = (name: string): void => {
  playSound(`${name}-sound`)
  cue(`${name}-cue`)
  buzz(name === 'a' ? 10 : 20)
  popup(`${name}-popup`)
}

const drain = () => ({
  sounds: takeSounds().map((s) => s.id),
  cues: takeCues().map((c) => c.words),
  buzzes: takeBuzzes(),
  popups: takePopups(),
})

test('two games never share their sounds, cues, buzzes or pop-ups', () => {
  const a = createContext()
  const b = createContext()
  provide(a, () => ask('a'))
  provide(b, () => ask('b'))
  expect(provide(a, drain)).toEqual({ sounds: ['a-sound'], cues: ['a-cue'], buzzes: [10], popups: ['a-popup'] })
  expect(provide(b, drain)).toEqual({ sounds: ['b-sound'], cues: ['b-cue'], buzzes: [20], popups: ['b-popup'] })
})

test("taking from outside a game's context sees nothing of it, and taking with the context sees it all", () => {
  const own = createContext()
  provide(own, () => ask('a'))
  // The page's own loop runs with no `provide` around it, as the shell's access and sound parts do.
  expect(drain()).toEqual({ sounds: [], cues: [], buzzes: [], popups: [] })
  expect({
    sounds: takeSounds(own).map((s) => s.id),
    cues: takeCues(own).map((c) => c.words),
    buzzes: takeBuzzes(own),
    popups: takePopups(own),
  }).toEqual({ sounds: ['a-sound'], cues: ['a-cue'], buzzes: [10], popups: ['a-popup'] })
})

const game = (goal: number) => async (path: string) => {
  const files: Record<string, string> = {
    'automata.json': JSON.stringify({
      format: 1,
      id: 'my-game',
      name: 'My game',
      size: [320, 180],
      languages: ['en'],
      start: 'play',
      content: [{ id: 'level', kind: 'level', path: 'content/level.json' }],
      assets: [],
    }),
    'content/level.json': JSON.stringify({ format: 1, id: 'level', kind: 'level', goal: [goal, goal] }),
  }
  const text = files[path]
  if (text === undefined) throw new Error('missing')
  return text
}

test('each game reads its own content files, and a context that loaded none says so', async () => {
  defineKind('level', z.looseObject({ goal: z.tuple([z.number(), z.number()]) }))
  const a = createContext()
  const b = createContext()
  await loadGame(game(1), a)
  await loadGame(game(2), b)
  expect(provide(a, () => content<{ goal: number[] }>('level').goal)).toEqual([1, 1])
  expect(provide(b, () => content<{ goal: number[] }>('level').goal)).toEqual([2, 2])
  expect(() => provide(createContext(), () => content('level'))).toThrow('No content file "level" is loaded')
})

const tracks = () => takeSounds().map((asked) => ['track' in asked ? asked.track : 'effect', asked.id])

test('two games never share their music or background sound', () => {
  const a = createContext()
  const b = createContext()
  provide(a, () => {
    playMusic('a-music')
    playBackground('a-wind')
  })
  provide(b, () => {
    stopMusic()
    stopBackground()
  })
  expect(provide(a, tracks)).toEqual([
    ['music', 'a-music'],
    ['background', 'a-wind'],
  ])
  expect(provide(b, tracks)).toEqual([
    ['music', undefined],
    ['background', undefined],
  ])
})

test("music asked for inside a game's context is not seen from outside it, and is seen with the context", () => {
  const own = createContext()
  provide(own, () => playMusic('garden', { resume: true }))
  expect(takeSounds()).toEqual([])
  expect(takeSounds(own)).toEqual([{ track: 'music', id: 'garden', options: { resume: true } }])
})

test('step 8, criterion 3: two games in two contexts each hear only their own steps before they run', () => {
  const one = createContext()
  const two = createContext()
  const heardOne: number[] = []
  const heardTwo: number[] = []
  const counting: Game<{ n: number }> = { init: () => ({ n: 0 }), update: (state) => state }
  const none = [{ down: [], sticks: {} }]
  provide(one, () => beforeStep((before) => heardOne.push(before.tick)))
  beforeStep((before) => heardTwo.push(before.tick), two)
  provide(one, () => {
    const state = step(counting, newState(counting, { players: 1, seed: 1 }), none)
    step(counting, state, none)
  })
  provide(two, () => step(counting, newState(counting, { players: 1, seed: 1 }), none))
  expect(heardOne).toEqual([0, 1])
  expect(heardTwo).toEqual([0])
})
