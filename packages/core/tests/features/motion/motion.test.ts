import { expect, test } from 'bun:test'
import { createContext, provide, motionLevel, setMotion } from '../../../src/index.ts'

test('CAM-22 motion belongs to the selected game context', () => {
  const other = createContext()
  provide(createContext(), () => {
    expect(motionLevel()).toBe(0)
    setMotion(1)
    setMotion(2, other)
    expect(provide(other, motionLevel)).toBe(2)
    expect(motionLevel()).toBe(1)
  })
})
