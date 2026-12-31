import { expect, test } from 'bun:test'
import { playerUp, radar, trackHeading } from '../../../src/ui-map/minimap/radar.ts'

const bounds2D = { x: -50, y: 15, width: 300, height: 600 }
const player = { x: -45, y: 20 }
const marker = { x: -5, y: 0 }

test('the heading override respects both game defaults until the player chooses', () => {
  for (const heading of [undefined, 'north', 'player']) {
    expect(playerUp(0, heading)).toBe(heading === 'player')
    expect(playerUp(1, heading)).toBe(false)
    expect(playerUp(2, heading)).toBe(true)
  }
})

test('the player stays centred near a map corner and north rides the rim in player-up mode', () => {
  for (const [heading, x, y, northX, northY] of [
    [0, 84, 24, 60, 7],
    [90, 48, 12, 7, 36],
    [180, 36, 48, 60, 65],
    [-90, 72, 60, 113, 36],
  ] as const) {
    for (const rotate of [false, true]) {
      const view = radar(120, 72, bounds2D, player, heading, rotate)
      expect(view.screen(player)).toEqual({ x: 60, y: 36 })
      expect(view.screen(marker).x).toBeCloseTo(rotate ? x : 84)
      expect(view.screen(marker).y).toBeCloseTo(rotate ? y : 24)
      expect(view.direction).toBe(rotate ? 0 : heading)
      expect(view.cone).toBeCloseTo(25.2)
      if (rotate) {
        expect(view.north!.x).toBeCloseTo(northX)
        expect(view.north!.y).toBeCloseTo(northY)
      } else expect(view.north).toBeUndefined()
    }
  }
  expect(radar(120, 72, bounds2D, player, 0, false, 80).screen(marker)).toEqual({ x: 90, y: 21 })
})

test('the cone waits for explicit facing or a move of at least one plane unit', () => {
  const track = trackHeading()
  const view = (x: number, y: number, facing?: number) =>
    radar(120, 72, bounds2D, player, track({ x, y }, facing), false)
  expect(view(0, 0).cone).toBe(0)
  expect(view(0.5, 0).cone).toBe(0)
  expect(view(1.5, 0).direction).toBe(90)
  expect(view(1.5, 0).cone).toBeGreaterThan(0)
  expect(view(1.5, 0.75).direction).toBe(90)
  expect(view(0.5, -1).direction).toBe(-45)
  expect(view(0.5, -2, 175).direction).toBe(175)
  expect(view(0.5, -2.5).direction).toBe(175)
  expect(track(undefined, 90)).toBeUndefined()
  expect(track({ x: 10, y: 10 })).toBeUndefined()
  expect(view(10, 10, 0).cone).toBeGreaterThan(0)
})

test('slow movement sets and changes heading after each unit of displacement', () => {
  const track = trackHeading()
  expect(track({ x: 0, y: 0 })).toBeUndefined()
  for (const x of [0.2, 0.4, 0.6, 0.8]) expect(track({ x, y: 0 })).toBeUndefined()
  expect(track({ x: 1, y: 0 })).toBe(90)
  for (const y of [-0.2, -0.4, -0.6, -0.8]) expect(track({ x: 1, y })).toBe(90)
  expect(track({ x: 1, y: -1 })).toBe(0)
})

test('the objective intersects the inset box after the camera turns', () => {
  const east = { x: player.x + 120, y: player.y }
  const northUp = radar(120, 72, bounds2D, player, 90, false, 60)
  expect(northUp.edge()).toBeUndefined()
  expect(northUp.edge(player)).toBeUndefined()
  expect(northUp.edge({ x: player.x + 50, y: player.y })).toBeUndefined()
  expect(northUp.edge(east)).toEqual({ x: 110, y: 36, angle: 0, inside: false })
  const turned = radar(120, 72, bounds2D, player, 90, true, 60).edge(east)!
  expect(turned.x).toBeCloseTo(60)
  expect(turned.y).toBeCloseTo(10)
  expect(turned.angle).toBeCloseTo(-Math.PI / 2)
})
