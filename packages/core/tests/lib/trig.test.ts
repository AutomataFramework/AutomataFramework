import { expect, test } from 'bun:test'
import { atan2, cos, sin } from '../../src/lib/trig.ts'

test('core trig is within a hair of Math on many angles', () => {
  for (let n = -2000; n <= 2000; n += 1) {
    const x = n * 0.0137
    expect(Math.abs(sin(x) - Math.sin(x))).toBeLessThan(1e-12)
    expect(Math.abs(cos(x) - Math.cos(x))).toBeLessThan(1e-12)
    const [y, z] = [Math.sin(n), Math.cos(n * 1.3)]
    expect(Math.abs(atan2(y, z) - Math.atan2(y, z))).toBeLessThan(1e-12)
  }
  expect([atan2(0, 0), atan2(1, 0), atan2(-1, 0), atan2(0, -1)]).toEqual([0, Math.PI / 2, -Math.PI / 2, Math.PI])
})
