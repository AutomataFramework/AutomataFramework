import { afterEach, describe, expect, test } from 'bun:test'
import { bounce } from '../src/rules/beam.ts'
import { enter, goHome, solveCourt, solveHall } from './play.ts'

afterEach(goHome)

const reversed = (way: number) => (way + 4) % 8

describe('light', () => {
  test('a mirror sends light back along the way it came when it is asked to undo itself', () => {
    for (let heading = 0; heading < 8; heading += 1)
      for (let turn = 0; turn < 8; turn += 1) {
        const out = bounce(heading, turn)
        expect(bounce(reversed(out), turn)).toBe(reversed(heading))
      }
  })

  test('the ray first crosses the hall to the far wall, and closed doors stay closed', async () => {
    const table = await enter()
    table.run(300)
    const { rays, doors } = table.now()
    expect(rays).toHaveLength(1)
    expect(rays[0]!.to3D.x).toBeCloseTo(4, 1)
    expect(doors.map(({ woken }) => woken)).toEqual([false, false])
  })
})

describe('doors and gates', () => {
  test('a shut door stops a person, and an open one lets them through', async () => {
    const table = await enter()
    table.go({ x: 1.5, z: -5.5, most: 400 })
    expect(table.now().feet3D.z).toBeGreaterThan(-4.1)
    solveHall(table)
    table.go({ x: 1, z: 1 })
    expect(table.go({ x: 1, z: -5.5 })).toBe(true)
  })

  test('a woken door stays open after the light has gone', async () => {
    const table = await enter()
    solveHall(table)
    table.press('turn')
    table.run(400)
    expect(table.now().doors[0]).toMatchObject({ lit: 0, open: 1 })
  })

  test('a gate opens under a person, waits for them, and shuts when the plate is free', async () => {
    const table = await enter()
    solveHall(table)
    table.go({ x: 1, z: 1 })
    table.go({ x: 1, z: -5.4 })
    table.go({ x: -2.5, z: -7 })
    table.run(90)
    expect(table.now().gates[0]!.open).toBe(1)
    table.go({ x: 0, z: -6 })
    table.run(120)
    expect(table.now().gates[0]).toMatchObject({ pressed: false, open: 0 })
  })

  test('nobody can be shut inside the niche', async () => {
    const table = await enter()
    solveHall(table)
    solveCourt(table)
    table.go({ x: -3.2, z: -9.4 })
    table.go({ x: -3.6, z: -8 })
    expect(table.go({ x: -5.6, z: -8 })).toBe(true)
    const stone = table.now().things.find(({ kind }) => kind === 'stone')!
    expect(stone.position3D).toMatchObject({ x: -2.5, z: -7 })
    expect(table.go({ x: -3.6, z: -8 })).toBe(true)
  })
})

describe('hands', () => {
  test('a thing that is put down stands on the floor grid and clear of the walls', async () => {
    const table = await enter()
    table.go({ x: -1.5, z: -0.2, yaw: 0, pitch: -20 })
    table.press('use')
    expect(table.now().held).toBe('mirror-hall')
    table.go({ x: -3.4, z: -3.4, most: 400 })
    table.press('use')
    const { held, things } = table.now()
    const { x, z } = things.find(({ id }) => id === 'mirror-hall')!.position3D
    if (held === null) {
      expect([x * 2, z * 2].every(Number.isInteger)).toBe(true)
      expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(4)
    }
    expect(table.go({ x: 0, z: 0 })).toBe(true)
  })
})
