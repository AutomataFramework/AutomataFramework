import { expect, test } from 'bun:test'
import { compassPlaces, flatPlace, pinPlace, type CompassMark } from '../../../src/entries/goals.ts'

const facing = { position2D: { x: 0, y: 0 }, degrees: 0 }
const mark = (x: number, y: number, id = 'target'): CompassMark => ({ id, kind: 'goal', position2D: { x, y } })

const target = (x: number, y: number, degrees = 0) =>
  compassPlaces({ ...facing, degrees }, [mark(x, y)]).find((place) => place.kind === 'goal')

test('CAM-54 bearings pin behind the view and centre at the camera', () => {
  expect(target(1, 0)).toMatchObject({ share: 1, side: 'on' })
  expect(target(0, -1)).toMatchObject({ share: 0, side: 'on' })
  expect(target(-1, 1)).toMatchObject({ share: -1, side: 'left' })
  expect(target(1, 1)).toMatchObject({ share: 1, side: 'right' })
  expect(target(0, 0, 145)).toMatchObject({ share: 0, side: 'on', distance: 0 })
  expect(target(-1, 1, 170)?.side).toBe('on')
})

test('CAM-55 letters turn independently of grouped marks', () => {
  expect(compassPlaces(facing, []).map(({ kind, share, side }) => [kind, share, side])).toEqual([
    ['south', -1, 'left'],
    ['west', -1, 'on'],
    ['north', 0, 'on'],
    ['east', 1, 'on'],
  ])
  expect(compassPlaces({ ...facing, degrees: 90 }, []).find((place) => place.kind === 'east')?.share).toBe(0)
  const marks = [mark(1, -20, 'far'), { ...mark(0, -3, 'near'), kind: 'pin' as const }]
  const places = compassPlaces(facing, marks)
  expect(places).toHaveLength(5)
  expect(places).toContainEqual({ id: 'near', kind: 'pin', share: 0, side: 'on', distance: 3, more: 1 })
  expect(compassPlaces(facing, marks.toReversed())).toEqual(places)
  expect(compassPlaces(facing, marks, { gap: 0.01 })).toHaveLength(6)
  expect(compassPlaces(facing, [mark(1, -1)], { span: 60 })).toContainEqual(
    expect.objectContaining({ id: 'target', side: 'right' }),
  )
})

test('CAM-56 pins invert the map plane on x and z', () => {
  const point = { x: 5, y: 7, z: -4 }
  const flat = flatPlace(point)
  expect(flat).toEqual({ x: 5, y: -4 })
  expect(flatPlace(flat)).toBe(flat)
  const origin3D = { x: -10, y: 3, z: -20 }
  const scale = 8
  expect(
    pinPlace({ x: (point.x - origin3D.x) * scale, y: (point.z - origin3D.z) * scale }, { origin3D, scale }),
  ).toEqual(flat)
})
