import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Simulation,
  buzz,
  content,
  createSimulationHost,
  cue,
  loadGame,
  playBackground,
  playMusic,
  playSound,
  popup,
  stopBackground,
  stopMusic,
  takeBuzzes,
  takePopups,
} from '../../../src/index.ts'
import { takeCues } from '../../../src/browser.ts'
import { takeSounds } from '../../../src/requests/queue.ts'

const ask = (simulation: Simulation, name: string): void => {
  playSound(simulation, `${name}-sound`)
  cue(simulation, `${name}-cue`)
  buzz(simulation, name === 'a' ? 10 : 20)
  popup(simulation, `${name}-popup`)
}

const drain = (simulation: Simulation) => ({
  sounds: takeSounds(simulation).map((s) => s.id),
  cues: takeCues(simulation).map((c) => c.words),
  buzzes: takeBuzzes(simulation),
  popups: takePopups(simulation),
})

test('two games never share their sounds, cues, buzzes or pop-ups', () => {
  const a = createSimulationHost()
  const b = createSimulationHost()
  ask(testSimulation(a), 'a')
  ask(testSimulation(b), 'b')
  expect(drain(testSimulation(a))).toEqual({ sounds: ['a-sound'], cues: ['a-cue'], buzzes: [10], popups: ['a-popup'] })
  expect(drain(testSimulation(b))).toEqual({ sounds: ['b-sound'], cues: ['b-cue'], buzzes: [20], popups: ['b-popup'] })
})

test("taking from outside a game's context sees nothing of it, and taking with the context sees it all", () => {
  const own = createSimulationHost()
  ask(testSimulation(own), 'a')
  // The page's own loop runs with no `provide` around it, as the shell's access and sound parts do.
  expect(drain(testSimulation())).toEqual({ sounds: [], cues: [], buzzes: [], popups: [] })
  expect({
    sounds: takeSounds(testSimulation(own)).map((s) => s.id),
    cues: takeCues(testSimulation(own)).map((c) => c.words),
    buzzes: takeBuzzes(testSimulation(own)),
    popups: takePopups(testSimulation(own)),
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
  const a = createSimulationHost()
  const b = createSimulationHost()
  await loadGame(game(1), a)
  await loadGame(game(2), b)
  expect(content<{ goal: number[] }>(a, 'level').goal).toEqual([1, 1])
  expect(content<{ goal: number[] }>(b, 'level').goal).toEqual([2, 2])
  expect(() => content(createSimulationHost(), 'level')).toThrow('No content file "level" is loaded')
})

const tracks = (simulation: Simulation) =>
  takeSounds(simulation).map((asked) => ['track' in asked ? asked.track : 'effect', asked.id])

test('two games never share their music or background sound', () => {
  const a = createSimulationHost()
  const b = createSimulationHost()
  playMusic(testSimulation(a), 'a-music')
  playBackground(testSimulation(a), 'a-wind')
  stopMusic(testSimulation(b))
  stopBackground(testSimulation(b))
  expect(tracks(testSimulation(a))).toEqual([
    ['music', 'a-music'],
    ['background', 'a-wind'],
  ])
  expect(tracks(testSimulation(b))).toEqual([
    ['music', undefined],
    ['background', undefined],
  ])
})

test("music asked for inside a game's context is not seen from outside it, and is seen with the context", () => {
  const own = createSimulationHost()
  playMusic(testSimulation(own), 'garden', { resume: true })
  expect(takeSounds(testSimulation())).toEqual([])
  expect(takeSounds(testSimulation(own))).toEqual([{ track: 'music', id: 'garden', options: { resume: true } }])
})
