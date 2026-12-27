import { expect, test } from 'bun:test'
import { createSimulationHost, faceFrom, hashState, takeFacing } from '@automataframework/core'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { catalog } from '../../../src/entries/catalog.ts'
import {
  compass,
  compassItem,
  compassPlaces,
  flatPlace,
  pinPlace,
  type CompassMark,
} from '../../../src/entries/goals.ts'

const facing = { position2D: { x: 0, y: 0 }, degrees: 0 }
const goal = (x: number, y: number, id = 'gate'): CompassMark => ({ id, kind: 'goal', position2D: { x, y } })
const target = (x: number, y: number, degrees = 0) =>
  compassPlaces({ ...facing, degrees }, [goal(x, y)]).find((place) => place.kind === 'goal')

test('CAM-53 a compass reads only its own latest heading outside the state hash', () => {
  using own = createSimulationHost()
  using other = createSimulationHost()
  const simulation = testSimulation(own)
  const before = hashState(simulation)
  faceFrom(own, facing)
  faceFrom(own, { ...facing, degrees: 90 })
  expect(takeFacing(other)).toBeUndefined()
  expect(compassPlaces(takeFacing(own)!, [goal(1, 0)])).toContainEqual(
    expect.objectContaining({ id: 'gate', share: 0 }),
  )
  expect(takeFacing(own)).toBeUndefined()
  expect(hashState(simulation)).toBe(before)
})

test('CAM-54 bearings pin behind the view and centre at the camera', () => {
  expect(target(1, 0)).toMatchObject({ share: 1, side: 'on' })
  expect(target(0, -1)).toMatchObject({ share: 0, side: 'on' })
  expect(target(-1, 1)).toMatchObject({ share: -1, side: 'left' })
  expect(target(1, 1)).toMatchObject({ share: 1, side: 'right' })
  expect(target(0, 0, 145)).toMatchObject({ share: 0, side: 'on', distance: 0 })
  expect(target(-1, 1, 170)?.side).toBe('on')
  expect(compassPlaces(facing, [goal(1, -1)], { span: 60 })).toContainEqual(
    expect.objectContaining({ id: 'gate', side: 'right' }),
  )
})

test('CAM-55 letters turn independently of grouped marks', () => {
  expect(compassPlaces(facing, []).map(({ kind, share, side }) => [kind, share, side])).toEqual([
    ['south', -1, 'left'],
    ['west', -1, 'on'],
    ['north', 0, 'on'],
    ['east', 1, 'on'],
  ])
  expect(compassPlaces({ ...facing, degrees: 90 }, []).find((place) => place.kind === 'east')?.share).toBe(0)
  const marks = [goal(1, -20), goal(-1, -20, 'tower'), { ...goal(0, -3, 'camp'), kind: 'pin' as const }]
  const places = compassPlaces(facing, marks)
  expect(places).toHaveLength(5)
  expect(places).toContainEqual({ id: 'camp', kind: 'pin', share: 0, side: 'on', distance: 3, more: 2 })
  expect(compassPlaces(facing, marks.toReversed())).toEqual(places)
  expect(compassPlaces(facing, marks, { gap: 0.01 })).toHaveLength(7)
})

test('CAM-55 equal distances break ties by id and a gap exactly wide enough keeps both marks', () => {
  const marks = [goal(0, -1, 'tower'), goal(0, -1), goal(1, 0, 'port')]
  const places = compassPlaces(facing, marks, { gap: 1 })
  expect(places).toHaveLength(6)
  expect(places).toContainEqual(expect.objectContaining({ id: 'gate', more: 1 }))
  expect(places).toContainEqual(expect.objectContaining({ id: 'port', more: 0 }))
})

test('CAM-56 pins invert the map plane on x and z', () => {
  const flat = flatPlace({ x: 5, y: 7, z: -4 })
  expect(flat).toEqual({ x: 5, y: -4 })
  expect(flatPlace(flat)).toBe(flat)
  expect(pinPlace({ x: 120, y: 128 }, { origin3D: { x: -10, y: 3, z: -20 }, scale: 8 })).toEqual(flat)
})

test('CAM-57 the catalog supplies a top compass with an optional map plane', () => {
  expect(catalog).toContain(compass)
  expect(compass.needs).toEqual(['goals'])
  expect(compass.shows?.on).toEqual(['compass.turned'])
  expect(compass.hudItems?.compass).toBe(compassItem)
  const item = { type: 'compass', where: 'top', map: 'town' } as const
  const plane = { origin3D: { x: 1, y: 2, z: 3 }, scale: 8 }
  expect(compassItem.parse({ ...item, plane })).toEqual({ ...item, plane })
  expect(compassItem.safeParse({ ...item, plane: { ...plane, scale: 0 } }).success).toBe(false)
  expect(compassItem.safeParse({ ...item, where: 'bottom' }).success).toBe(false)
})
