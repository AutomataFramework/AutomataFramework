import { test, expect } from 'bun:test'
import { reference } from './game.ts'
import { reader } from './files.ts'
test('FIG-22 Wave lifts the right hand and returns while the torso stays centred', async () => {
  const draw = await reference(reader('mesh'))
  const tops = []
  for (const ticks of [0, 15, 30, 45]) {
    // oxlint-disable-next-line no-await-in-loop
    const { owner, width } = await draw(ticks)
    const first = owner.findIndex((value, index) => value === 82 && index % width > 180)
    expect(first).toBeGreaterThan(0)
    tops.push(Math.floor(first / width))
    for (let row = 100; row < 150; row++)
      expect(owner.slice(row * width + 135, row * width + 185).every((value) => value === 82)).toBe(true)
  }
  expect(tops[0]).toBeGreaterThan(tops[1]!)
  expect(tops[1]).toBeGreaterThan(tops[2]!)
  expect(tops[3]).toBe(tops[1]!)
})
