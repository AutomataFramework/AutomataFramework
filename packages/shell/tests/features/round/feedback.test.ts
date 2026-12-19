import { expect, test } from 'bun:test'
import {
  type Feedback,
  type Game,
  createContext,
  death,
  fade,
  hitFlash,
  newState,
  provide,
  release,
  rumble,
  shake,
  signpost,
  step,
  takeFeedback,
  win,
} from '@automataframework/core'
import { createEvents } from '../../../src/features/bus/bus.ts'
import { createViewer } from '../../../src/features/replay/viewer.ts'
import { keepRounds } from '../../../src/features/round/round.ts'
import { createSettings } from '../../../src/features/settings/settings.ts'
import { connectSound } from '../../../src/features/sound/sound.ts'

const game: Game<{}> = {
  init: () => ({}),
  update(state) {
    shake(1)
    hitFlash(0.5)
    rumble(1)
    fade(state.tick, 1, 2, 3)
    signpost('here', state.tick)
    death(state.tick)
    if (state.tick === 2) win(state)
    return state
  },
}

test('A3: replay keeps visual feedback, drops rumble and stays silent on seeks and close', () => {
  const own = createContext()
  let state = provide(own, () => newState(game, { players: 1, seed: 8 }))
  const rounds = keepRounds({
    game,
    own,
    on: true,
    state: {
      get: () => state,
      set: (next) => {
        state = next
      },
    },
  })
  rounds.begin()
  const inputs = [{ down: [], sticks: {} }]
  for (let tick = 0; tick < 3; tick++) {
    rounds.note(inputs)
    state = provide(own, () => step(game, state, inputs))
    rounds.stepped(false)
    expect(takeFeedback(own).map((item) => item.type)).toEqual(['shake', 'flash', 'rumble', 'fade', 'sign', 'death'])
  }
  const port = rounds.port()
  if (!port) throw new Error('Missing round')
  const viewer = createViewer(() => {})
  viewer.open(port)
  viewer.step()
  expect(takeFeedback(own)).toEqual([
    { type: 'shake', strength: 1 },
    { type: 'flash', strength: 0.5 },
    { type: 'fade', at: 0, out: 1, hold: 2, in: 3 },
    { type: 'sign', words: 'here', at: 0, ticks: 180 },
    { type: 'death', at: 0, ticks: 150 },
  ])
  viewer.command('go-to', 2)
  expect(takeFeedback(own)).toEqual([])
  viewer.step()
  expect(rounds.same()).toBe(true)
  expect(takeFeedback(own).some((item) => item.type === 'rumble')).toBe(false)
  viewer.command('close')
  expect(takeFeedback(own)).toEqual([])
  release(own)
})

test('the frame sends feedback to bus listeners once and discards hidden requests', () => {
  const own = createContext()
  const events = createEvents()
  const seen: Feedback[][] = []
  events.on('feedback', (items) => seen.push(items))
  const settings = createSettings({ get: () => null, set: () => {}, remove: () => {} }, 'test', ['en'], {
    languages: ['en'],
    lessMotion: false,
    moreContrast: false,
    fontPx: 16,
  })
  const sound = connectSound({
    own,
    settings: { get: settings.all, subscribe: settings.subscribe },
    sounds: [],
    read: async () => new Blob(),
    arrived: () => {},
    canBuzz: false,
    popup: () => {},
    feedback: (items) => events.emit('feedback', items),
  })
  provide(own, () => rumble(1))
  sound.frame()
  sound.hidden(true)
  provide(own, () => shake(1))
  sound.frame()
  sound.hidden(false)
  sound.frame()
  expect(seen).toEqual([[{ type: 'rumble', strength: 1, milliseconds: 200 }]])
})
