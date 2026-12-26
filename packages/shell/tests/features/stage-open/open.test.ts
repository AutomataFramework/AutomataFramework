import { test, expect, spyOn } from 'bun:test'
import { atom } from 'nanostores'
import type { Stage, QualityLevel, LookPort } from '@automataframework/core'
import { createEngine } from '@automataframework/core'
import { graphicsLevels, createGraphics } from '../../../src/page/graphics.ts'
import { prepareStage, stageGraphics } from '../../../src/stage/open.ts'
test('BFY-31 stage graphics forwards every resolved quality level when supported', () => {
  const timer = spyOn(globalThis, 'setInterval').mockImplementation(() => 0 as never)
  try {
    const levels: QualityLevel[] = []
    const caps: number[] = []
    const stage = { limitPixelRatio: (cap: number) => caps.push(cap) } as unknown as Stage
    const api = {} as Parameters<typeof stageGraphics>[1]
    stageGraphics(
      stage,
      api,
      () => 2,
      () => false,
    )
    const looks: LookPort = {
      names: () => ['plain'],
      current: () => 'plain',
      choose: () => {},
      qualities: () => ['low', 'medium', 'high'],
      setQuality: (level) => levels.push(level),
    }
    Object.assign(stage, { looks })
    const graphics = stageGraphics(
      stage,
      api,
      () => 1,
      () => false,
    )
    graphics.level.set(2)
    graphics.level.set(3)
    expect(levels).toEqual(['low', 'medium', 'high'])
    expect(caps).toEqual([1.5, 1, 1.5, Infinity])
  } finally {
    timer.mockRestore()
  }
})

test('a plan without a stage tells the author which module to add', async () => {
  const { plan } = await createEngine().build()
  await expect(
    prepareStage(
      {} as Parameters<typeof prepareStage>[0],
      { parent: {} } as Parameters<typeof prepareStage>[1],
      atom({ top: 0, left: 0, width: 360, height: 640 }),
      plan,
    ),
  ).rejects.toThrow('Add module2D() or module3D().')
})

test('the menu and the renderer offer Ultra only when the device lists it', () => {
  expect(graphicsLevels()).toEqual([1, 2, 3])
  expect(graphicsLevels(['low', 'high'])).toEqual([1, 3])
  expect(graphicsLevels(['low', 'medium', 'high', 'ultra'])).toEqual([1, 2, 3, 4])
  expect(createGraphics({ setting: () => 4, coarse: false, qualities: ['low', 'medium'] }).level.get()).toBe(2)
  expect(createGraphics({ setting: () => 4, coarse: false, qualities: ['high', 'ultra'] }).level.get()).toBe(4)
})
