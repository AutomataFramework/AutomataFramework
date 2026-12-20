import { test, expect } from 'bun:test'
import { cameras3D, camerasKind3D } from '../../../src/scene.ts'
import { cameras } from '../../fixtures/cameras/cameras.ts'
import json from '../../fixtures/cameras/cameras.json' with { type: 'json' }
test('settings in code and JSON agree and nested fields default independently', () => {
  expect(cameras3D(cameras)).toEqual(camerasKind3D.parse(json))
  expect(cameras3D()).toEqual(cameras3D(cameras))
  expect(cameras3D({ look: { stickSpeed: { x: 90 } } }).look.stickSpeed).toEqual({ x: 90, y: 120 })
  expect(cameras3D().orbit.turnSpeed).toBeCloseTo(114.591559, 5)
  expect(() => cameras3D({ photo: { speed: Infinity } })).toThrow('"photo.speed" must be a finite number.')
})
