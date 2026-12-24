import { expect, test } from 'bun:test'
import { type ResourceUID, firstUid, newUid } from '../../../src/index.ts'
import { hashText } from '../../../src/lib/hash-json.ts'

test('one kind and one id give one uid, fixed forever, because files on disk hold it', () => {
  expect(firstUid('scene2D', 'yard')).toBe('uid://f0ap4nrapkvoa' as ResourceUID)
  expect(firstUid('controls', 'controls')).toBe('uid://4fhlc8ardjo9a' as ResourceUID)
  expect(firstUid('scene3D', 'yard')).not.toBe(firstUid('scene2D', 'yard'))
  expect(firstUid('hud', 'yard')).not.toBe(firstUid('hu', 'dyard'))
})

test('a uid has 13 digits also for a small hash, and its digits are the hash of the kind and the id', () => {
  for (let index = 0; index < 500; index++) {
    const uid = firstUid('level', 'place-' + index)
    expect(uid).toMatch(/^uid:\/\/[0-9a-f][0-9a-v]{12}$/)
    const digits = uid
      .slice(6)
      .split('')
      .reduce((value, digit) => value * 32n + BigInt(parseInt(digit, 32)), 0n)
    expect(digits).toBe(hashText('level/place-' + index))
  }
})

test('a taken uid gives the next one of a fixed series, and nothing is written to the taken set', () => {
  const first = firstUid('scene2D', 'yard')
  expect(newUid(new Set(), 'scene2D', 'yard')).toBe(first)
  const taken = new Set<ResourceUID>([first])
  const second = newUid(taken, 'scene2D', 'yard')
  expect(second).not.toBe(first)
  expect(newUid(new Set([first]), 'scene2D', 'yard')).toBe(second)
  expect(taken.size).toBe(1)
  const third = newUid(new Set([first, second]), 'scene2D', 'yard')
  expect([first, second]).not.toContain(third)
  expect(newUid(new Set([second]), 'scene2D', 'yard')).toBe(first)
})
