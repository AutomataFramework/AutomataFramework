import { expect, test } from 'bun:test'
import { createContext, motionLevel, provide, setMotion } from '@automataframework/core'
import { createSettings } from '../../../src/features/settings/settings.ts'
import { followMotion } from '../../../src/features/motion-port/motion.ts'

test('CAM-30 motion follows the initial setting and each change once in the game context', () => {
  const settings = createSettings({ get: () => null, set() {}, remove() {} }, 'yard', ['en'], {
    languages: ['en'],
    lessMotion: true,
    moreContrast: false,
    fontPx: 16,
  })
  const own = createContext()
  const levels: number[] = []
  const stop = followMotion(settings, own, (level, context) => {
    setMotion(level, context)
    levels.push(provide(own, motionLevel))
  })
  settings.set('motion', 2)
  settings.set('master', 30)
  settings.set('motion', 1)
  settings.set('motion', 0)
  stop()
  expect(levels).toEqual([2, 1, 0])
})
