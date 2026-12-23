import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { buzz, createContext, provide, release } from '@automataframework/core'
import { createSettings } from '../../../src/settings/settings.ts'
import { buzzPhone } from '../../../src/devices/phone.ts'
import { connectSound } from '../../../src/sound/sound.ts'

test('A22: the phone plays the longest buzz once and drops hidden and disabled requests', () => {
  const own = createContext()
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
    canBuzz: true,
    feedback: () => {},
    popup: () => {},
  })
  const calls: number[] = []
  const original = Object.getOwnPropertyDescriptor(navigator, 'vibrate')
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (ms: number) => calls.push(ms) > 0 })
  try {
    provide(own, () => {
      buzz(testSimulation(), 40)
      buzz(testSimulation(), 80)
      buzz(testSimulation(), 20)
    })
    sound.frame()
    expect(calls).toEqual([80])
    buzzPhone([120], { canBuzz: false, settings: { get: settings.all } })
    expect(calls).toEqual([80])
    sound.hidden(true)
    provide(own, () => buzz(testSimulation(), 100))
    sound.frame()
    sound.hidden(false)
    sound.frame()
    settings.set('buzz', false)
    provide(own, () => buzz(testSimulation(), 60))
    sound.frame()
    settings.set('buzz', true)
    sound.frame()
    expect(calls).toEqual([80])
  } finally {
    if (original) Object.defineProperty(navigator, 'vibrate', original)
    else Reflect.deleteProperty(navigator, 'vibrate')
    release(own)
  }
})
