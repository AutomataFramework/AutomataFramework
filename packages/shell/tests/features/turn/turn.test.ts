import { expect, test } from 'bun:test'
import { turnOf } from '../../../src/features/turn/turn.ts'

test('G49 · only a wrong-way touch screen owned by the game needs turning', () => {
  const device = { coarse: true, ownsScreen: true, held: 'portrait', locked: false, dismissed: false } as const
  expect(turnOf('landscape', device)).toBe('turn it')
  expect(turnOf('both', device)).toBe('fine')
  expect(turnOf('portrait', device)).toBe('fine')
  for (const change of [{ coarse: false }, { ownsScreen: false }, { locked: true }, { dismissed: true }])
    expect(turnOf('landscape', { ...device, ...change })).toBe('fine')
})
