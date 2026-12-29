import { test, expect } from 'bun:test'
import { checkFile, contentValue } from '@automataframework/core'
import { cameras3D, camerasKind } from '../../../src/scene.ts'
import { overrideSettings } from '../../../src/camera-settings/overrides.ts'
import { cameras } from '../../fixtures/cameras/cameras.ts'
import json from '../../fixtures/cameras/cameras.json' with { type: 'json' }
test('settings in code and JSON agree and nested fields default independently', () => {
  expect(cameras3D(cameras)).toEqual(cameras3D(json))
  expect(cameras3D({ format: 3 })).toEqual(cameras3D(cameras))
  expect(cameras3D({ look: { stickSpeed: { x: 90 } } }).look.stickSpeed).toEqual({ x: 90, y: 120 })
  expect(cameras3D().orbit.turnSpeed).toBeCloseTo(114.591559, 5)
  expect(() => cameras3D({ photo: { speed: Infinity } })).toThrow('"photo.speed" must be a finite number.')
})

const limit = 20 * 57.29577951308232
const file = (format: number, turnSpeed: number) => ({ format, id: 'cameras', kind: 'cameras3D', orbit: { turnSpeed } })
const read = (data: object) => {
  const entry = { id: 'cameras', kind: 'cameras3D', path: 'config/cameras.json' }
  return checkFile(JSON.stringify(data, null, 2), entry, { cameras3D: camerasKind })
}
test('format 1 turns in radians, format 2 in degrees, and both give the same bits', () => {
  for (const radians of [0.1, 1, 2, 3.3, 20]) {
    const older = contentValue(camerasKind, file(1, radians))
    expect(older.orbit.turnSpeed).toBe(radians * 57.29577951308232)
    expect(contentValue(camerasKind, file(2, older.orbit.turnSpeed))).toEqual(older)
    expect(cameras3D({ orbit: { turnSpeed: radians } }).orbit).toEqual(older.orbit)
  }
  expect(cameras3D({ format: 2 })).toEqual(cameras3D({ format: 3 }))
})
const messages = (data: object) => {
  const result = read(data)
  return result.ok ? [] : result.problems.map(({ line, message }) => [line, message])
}
test('a limit is told in the unit of the file, and a newer camera file is refused', () => {
  expect(messages(file(1, 21))).toEqual([[6, '"orbit.turnSpeed" must be at most 20.']])
  expect(messages(file(2, limit + 1))).toEqual([[6, `"orbit.turnSpeed" must be at most ${limit}.`]])
  expect(messages(file(5, 2))).toEqual([[2, 'config/cameras.json has format 5. This version reads format 4.']])
  expect(() => cameras3D({ format: 5 })).toThrow('"cameras3D" has format 5. This version reads format 4.')
})

test('camera validation keeps its field paths and wording for every issue kind', () => {
  for (const [data, message] of [
    [{ orbit: { distance: 0 } }, '"orbit.distance" must be greater than 0.'],
    [{ target: '' }, '"target" must be at least 1.'],
    [{ pitch: -90 }, '"pitch" must be at least -89.'],
    [{ pitch: 90 }, '"pitch" must be at most 89.'],
    [{ look: { deadZone: 1 } }, '"look.deadZone" must be less than 1.'],
    [{ yaw: 'north' }, '"yaw" must be a finite number.'],
    [{ turns: 1 }, '"turns" must be of type boolean.'],
    [{ orbit: { typo: true } }, '"orbit.typo" is unknown and should be removed.'],
    [{ shoulder: { restTier: 'near' } }, '"shoulder.restTier" must be middle or far.'],
    [{ fixed: {} }, '"fixed" Invalid input.'],
    [{ shoulder: { tiers: { far: 1 } } }, '"shoulder.tiers" must put near below middle and middle below far.'],
  ] as const)
    expect(() => cameras3D(data)).toThrow(message)
})

test('format 4 gives each mode its own dip and pointer smoothing', () => {
  const settings = cameras3D({ format: 4 })
  expect(cameras3D()).toEqual(settings)
  expect(settings.softZone.enabled).toBe(true)
  expect(settings.look.deadZone).toBe(0.02)
  const response = { frequency: 3.2, dampingRatio: 1, initialResponse: 0 }
  for (const mode of [settings.orbit, settings.shoulder]) {
    expect(mode.pointerSmoothing).toBe(true)
    expect(mode.dip).toEqual({ most: 0.25, from: 5, full: 20, response })
  }
  expect(settings.firstPerson.pointerSmoothing).toBe(false)
  expect(settings.firstPerson.headHeight).toBeUndefined()
  expect(settings.firstPerson.dip).toEqual({ most: 0.1, from: 4, full: 18, response })
  expect(settings.follow.response.initialResponse).toBe(2)
  expect(settings.anchor.response.initialResponse).toBe(2)
  expect(settings.look.response.initialResponse).toBe(1)
  expect(cameras3D({ firstPerson: { pointerSmoothing: true } }).firstPerson.pointerSmoothing).toBe(true)
  for (const firstPerson of [{ dip: { most: 0.101 } }, { sprintWiden: 5 }, { pitchHigh: 90 }, { dip: { full: 4 } }])
    expect(() => cameras3D({ format: 4, firstPerson })).toThrow()
})
test('format 3 keeps box framing and moves shoulder dip tuning without changing the file', () => {
  const old = { format: 3, shoulder: { dipMost: 0.4, dipFrom: 7, boxAcross: 2 } }
  const settings = cameras3D(old)
  expect(settings).toEqual(
    cameras3D({ format: 4, softZone: { enabled: false }, shoulder: { boxAcross: 2, dip: { most: 0.4, from: 7 } } }),
  )
  expect(old.shoulder).toEqual({ dipMost: 0.4, dipFrom: 7, boxAcross: 2 })
  expect(cameras3D({ format: 3, shoulder: { dipFrom: 8 } }).shoulder.dip.most).toBe(0.25)
  expect(cameras3D({ format: 3, shoulder: { dipFrom: 21 } }).shoulder.dip.full).toBe(42)
  expect(() => cameras3D({ ...old, format: 4 })).toThrow('"shoulder.dipMost" is unknown')
})

test('a legacy dead zone still filters the stick independently of filtered look', () => {
  const { look } = cameras3D({ format: 3, look: { deadZone: 0.35 } })
  expect(look.stickDeadZone).toBe(0.35)
  expect(look.deadZone).toBe(0.02)
  expect(() => cameras3D({ format: 3, shoulder: { dipFrom: -1 } })).toThrow('"shoulder.dipFrom"')
})

test('unversioned settings preserve separate look and stick dead zones', () => {
  const { look } = cameras3D({ look: { deadZone: 0.05, stickDeadZone: 0.3 } })
  expect(look.deadZone).toBe(0.05)
  expect(look.stickDeadZone).toBe(0.3)
})

test('partial scene settings inherit nested responses and replace the whole lens', () => {
  const mode = cameras3D({
    format: 4,
    firstPerson: {
      projection: { type: 'orthographic', height: 12 },
      dip: { most: 0.05, response: { dampingRatio: 0.8 } },
      rollResponse: { frequency: 2 },
    },
  }).firstPerson
  const projection = { type: 'perspective', fieldOfView: 75 }
  const fields = overrideSettings(mode, {
    projection,
    dip: { response: { frequency: 3 } },
    rollResponse: { dampingRatio: 1 },
  })
  expect(fields.projection).toEqual(projection)
  expect(fields.dip).toEqual({ ...mode.dip, response: { ...mode.dip.response, frequency: 3 } })
  expect(fields.rollResponse).toEqual({ ...mode.rollResponse, dampingRatio: 1 })
})
