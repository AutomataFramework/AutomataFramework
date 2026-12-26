import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  buzz,
  rumble,
  createSimulationHost,
  defineGame,
  createFeel,
  Events,
  newState,
  step,
  memoryHost,
} from '@automataframework/core'
import { createSettings } from '../../../src/settings/settings.ts'
import { connectSound } from '../../../src/sound/sound.ts'

test('A22: the phone plays the longest buzz once and drops hidden and disabled requests', () => {
  const own = createSimulationHost()
  const settings = createSettings({ get: () => null, set: () => {}, remove: () => {} }, 'test', ['en'], {
    languages: ['en'],
    lessMotion: false,
    moreContrast: false,
    fontPx: 16,
  })
  const calls: { strength: number; milliseconds: number }[] = []
  const platform = memoryHost()
  platform.haptic = (pulse) => calls.push(pulse)
  const sound = connectSound({
    own,
    settings: { get: settings.all, subscribe: settings.subscribe },
    sounds: [],
    read: async () => new Blob(),
    arrived: () => {},
    canBuzz: true,
    haptic: platform.haptic,
    feedback: () => {},
    popup: () => {},
  })
  try {
    buzz(testSimulation(own), 40)
    buzz(testSimulation(own), 80)
    buzz(testSimulation(own), 20)
    sound.frame()
    expect(calls).toEqual([{ strength: 1, milliseconds: 80 }])
    sound.hidden(true)
    buzz(testSimulation(own), 100)
    sound.frame()
    sound.hidden(false)
    sound.frame()
    settings.set('buzz', false)
    buzz(testSimulation(own), 60)
    sound.frame()
    settings.set('buzz', true)
    sound.frame()
    expect(calls).toEqual([{ strength: 1, milliseconds: 80 }])
    calls.length = 0
    const game = defineGame({
      modules: [
        createFeel({
          kind: 'feel',
          id: 'feel',
          format: 1,
          entries: [{ id: 'hit', event: 'hit', haptics: { strength: 0.9, milliseconds: 50, phone: true } }],
        }),
      ],
      systems: {
        onTick: [
          (simulation) => {
            rumble(simulation, 0.2, 50)
            simulation.trigger(Events.hit, { strength: 1 })
          },
        ],
      },
    })
    step(game, newState(game, { seed: 1, players: 1 }, own), [])
    sound.frame()
    expect(calls).toEqual([
      { strength: 0.2, milliseconds: 50 },
      { strength: 0.9, milliseconds: 50 },
    ])
  } finally {
    own.destroy()
  }
})
