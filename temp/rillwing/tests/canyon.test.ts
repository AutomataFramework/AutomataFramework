import { describe, expect, test } from 'bun:test'
import { canyonLength, frameAt, locate, nestAt, place3D, rockNear, startAt } from '../src/canyon.ts'
import { hangDown, needed } from '../src/rules/down.ts'
import { gatherer, takeOff } from './play.ts'

describe('the canyon', () => {
  test('a place turned into metres along and across comes back the same', () => {
    for (let s = 40; s < canyonLength - 40; s += 37)
      for (const d of [-7, 0, 7]) {
        const found = locate(place3D(s, d, 10), s + 5)
        expect(Math.abs(found.s - s)).toBeLessThan(0.6)
        expect(Math.abs(found.d - d)).toBeLessThan(0.6)
      }
  })

  test('there is always a way through that is wide enough for the bird', () => {
    for (let s = startAt; s < nestAt - 60; s += 4) {
      const gaps = [-6, -3, 0, 3, 6].flatMap((d) => [4, 9, 14, 20, 28].map((y) => rockNear(place3D(s, d, y), s, d).gap))
      expect(Math.max(...gaps)).toBeGreaterThan(2)
    }
  })
})

test('every piece of down hangs in open air, and there is plenty to spare', () => {
  const down = hangDown()
  expect(down.length).toBeGreaterThan(needed * 1.5)
  for (const { at3D } of down) {
    const along = Array.from({ length: canyonLength / 10 }, (_, index) => index * 10)
    const far = (s: number) => Math.hypot(frameAt(s).x - at3D.x, frameAt(s).z - at3D.z)
    const { s, d } = locate(at3D, along.toSorted((a, b) => far(a) - far(b))[0]!)
    expect(rockNear(at3D, s, d).gap).toBeGreaterThan(1)
  }
})

test('the camera stays out of the rock and above the water for a whole flight', async () => {
  const sky = await takeOff()
  const steer = gatherer()
  while (!sky.state.outcome) {
    sky.fly(1, steer)
    const { eye } = sky.game()
    const { s, d } = locate(eye.position3D, eye.s)
    expect(rockNear(eye.position3D, s, d).gap).toBeGreaterThan(0.3)
    expect(eye.position3D.y).toBeGreaterThan(0.6)
  }
})
