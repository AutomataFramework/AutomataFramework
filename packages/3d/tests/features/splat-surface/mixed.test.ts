import { expect, test } from 'bun:test'
import { reference } from './fixture.ts'
import { statue } from './statue.ts'
const read = async () => new Blob([new Uint8Array(statue())])
for (const front of [true, false])
  test('3D-23 crate in front ' + front, async () => {
    const result = await reference(front, false, 'default', read)
    expect(result.owner[90 * 320 + 160]).toBe(front ? 41 : 82)
    expect(result.owner.includes(41) && result.owner.includes(82)).toBe(true)
    expect(await reference(front, true, 'default', read)).toEqual(result)
  })
