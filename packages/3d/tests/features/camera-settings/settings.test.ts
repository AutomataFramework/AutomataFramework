import { test, expect } from 'bun:test'
import { checkFile, contentValue } from '@automataframework/core'
import { cameras3D, camerasKind3D } from '../../../src/scene.ts'
import { cameras } from '../../fixtures/cameras/cameras.ts'
import json from '../../fixtures/cameras/cameras.json' with { type: 'json' }
test('settings in code and JSON agree and nested fields default independently', () => {
  expect(cameras3D(cameras)).toEqual(cameras3D(json))
  expect(cameras3D()).toEqual(cameras3D(cameras))
  expect(cameras3D({ look: { stickSpeed: { x: 90 } } }).look.stickSpeed).toEqual({ x: 90, y: 120 })
  expect(cameras3D().orbit.turnSpeed).toBeCloseTo(114.591559, 5)
  expect(() => cameras3D({ photo: { speed: Infinity } })).toThrow('"photo.speed" must be a finite number.')
})

const limit = 20 * 57.29577951308232
const file = (format: number, turnSpeed: number) => ({ format, id: 'cameras', kind: 'cameras3D', orbit: { turnSpeed } })
const read = (data: object) => {
  const entry = { id: 'cameras', kind: 'cameras3D', path: 'config/cameras.json' }
  return checkFile(JSON.stringify(data, null, 2), entry, { cameras3D: camerasKind3D })
}
test('format 1 turns in radians, format 2 in degrees, and both give the same bits', () => {
  for (const radians of [0.1, 1, 2, 3.3, 20]) {
    const older = contentValue(camerasKind3D, file(1, radians))
    expect(older.orbit.turnSpeed).toBe(radians * 57.29577951308232)
    expect(contentValue(camerasKind3D, file(2, older.orbit.turnSpeed))).toEqual(older)
    expect(cameras3D({ orbit: { turnSpeed: radians } }).orbit).toEqual(older.orbit)
  }
  expect(cameras3D({ format: 2 })).toEqual(cameras3D())
})
const messages = (data: object) => {
  const result = read(data)
  return result.ok ? [] : result.problems.map(({ line, message }) => [line, message])
}
test('a limit is told in the unit of the file, and a newer camera file is refused', () => {
  expect(messages(file(1, 21))).toEqual([[6, '"orbit.turnSpeed" must be at most 20.']])
  expect(messages(file(2, limit + 1))).toEqual([[6, `"orbit.turnSpeed" must be at most ${limit}.`]])
  expect(messages(file(3, 2))).toEqual([[2, 'config/cameras.json has format 3. This version reads format 2.']])
  expect(() => cameras3D({ format: 3 })).toThrow('"cameras3D" has format 3. This version reads format 2.')
})
