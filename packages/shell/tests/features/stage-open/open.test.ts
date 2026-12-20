import { test, expect, spyOn } from 'bun:test'
import type { Stage } from '@automataframework/core'
import { stageGraphics } from '../../../src/features/stage-open/open.ts'
test('BFY-31 stage graphics forwards every resolved quality level when supported', () => {
  const timer = spyOn(globalThis, 'setInterval').mockImplementation(() => 0 as never)
  try {
    const levels: number[] = []
    const caps: number[] = []
    const stage = { limitPixelRatio: (cap: number) => caps.push(cap) } as unknown as Stage
    const api = {} as Parameters<typeof stageGraphics>[1]
    stageGraphics(
      stage,
      api,
      () => 2,
      () => false,
    )
    stage.quality = (level) => levels.push(level)
    const graphics = stageGraphics(
      stage,
      api,
      () => 1,
      () => false,
    )
    graphics.level.set(2)
    graphics.level.set(3)
    expect(levels).toEqual([1, 2, 3])
    expect(caps).toEqual([1.5, 1, 1.5, Infinity])
  } finally {
    timer.mockRestore()
  }
})
