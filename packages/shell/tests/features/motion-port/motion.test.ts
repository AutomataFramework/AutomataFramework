import { expect, test } from 'bun:test'
import { createSimulationHost, motionLevel, setMotion, shakeStrength } from '@automataframework/core'
import { createSettings } from '../../../src/settings/settings.ts'
import { followMotion } from '../../../src/devices/motion.ts'

test('CAM-30 motion follows the initial setting and each change once in the game context', () => {
  const settings = createSettings({ get: () => null, set() {}, remove() {} }, 'yard', ['en'], {
    languages: ['en'],
    lessMotion: true,
    moreContrast: false,
    fontPx: 16,
  })
  const own = createSimulationHost()
  const levels: number[] = []
  const stop = followMotion(settings, own, (level, context) => {
    setMotion(level, context)
    levels.push(motionLevel(own))
  })
  expect(shakeStrength(own)).toBe(1)
  settings.set('shakeStrength', 200)
  expect(shakeStrength(own)).toBe(2)
  settings.set('shakeStrength', 0)
  expect(shakeStrength(own)).toBe(0)
  settings.set('motion', 2)
  settings.set('master', 30)
  settings.set('motion', 1)
  settings.set('motion', 0)
  stop()
  expect(levels).toEqual([2, 1, 0])
})
