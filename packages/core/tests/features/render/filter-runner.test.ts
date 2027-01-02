import { expect, test } from 'bun:test'
import { filterRunner, filterSteps, type ScreenFilter } from '../../../src/render.ts'
import { filterView, observeFilter, requestFilter } from '../../lib/filter-view.ts'

const display = { width: 16, height: 8, tick: 0, tickProgress: 0, milliseconds: 0 }
const access = { lessMotion: false, lessFlashing: false }

test('scene, upscale and display groups each preserve request order', () => {
  const spaces = ['display', 'upscale', 'scene', 'upscale', 'display', 'scene'] as const
  const filters = spaces.map((space, index) => observeFilter({ space, name: space + index }).filter)
  expect(filterSteps(filters, filters.map(requestFilter)).map(({ id }) => id)).toEqual([
    'scene2',
    'scene5',
    'upscale1',
    'upscale3',
    'display0',
    'display4',
  ])
})

test('the first upscale step enlarges once and preserves native dimensions and target sampling', () => {
  const { owner, live } = filterView()
  const source = owner.texture('source', { width: 4, height: 2, format: 'rgba8unorm', use: ['read'] })
  const scene = observeFilter({ name: 'scene', space: 'scene' })
  const scale = observeFilter({ name: 'scale', space: 'upscale', filter: 'nearest' })
  const finish = observeFilter({ name: 'finish', filter: 'linear' })
  const filters = [finish.filter, scale.filter, scene.filter]
  const runner = filterRunner(owner, filters, filters.map(requestFilter))
  runner.draw(source, display, access)
  expect(
    [...live].slice(1).map(({ description }) => [description.width, description.height, description.filter]),
  ).toEqual([
    [4, 2, undefined],
    [16, 8, 'nearest'],
    [16, 8, 'linear'],
  ])
  expect(scene.frames[0]).toMatchObject({ width: 4, height: 2 })
  runner.draw(source, { ...display, nativeWidth: 3, nativeHeight: 1 }, access)
  for (const { frames } of [scale, finish]) {
    expect(frames[0]).toMatchObject({ width: 16, height: 8, nativeWidth: 4, nativeHeight: 2 })
    expect(frames[1]).toMatchObject({ nativeWidth: 3, nativeHeight: 1 })
  }
  runner.destroy()
  expect([...live]).toEqual([source])
  source.destroy()
  expect(live.size).toBe(0)
})

for (const historySource of ['self', 'input'] as const)
  test(historySource + ' history follows the previous frame and resets on cuts and either resize', () => {
    const { owner, live, copied } = filterView()
    const source = (width: number) => owner.texture('source', { width, height: 2, format: 'rgba8unorm', use: ['read'] })
    const first = source(4)
    const next = source(5)
    const options: Partial<ScreenFilter> = { historySource, space: 'upscale' }
    const { filter, frames, previous } = observeFilter(options)
    const runner = filterRunner(owner, [filter], [requestFilter(filter)])
    const output = runner.draw(first, display, access)
    expect(previous()).toBe(first.texture)
    runner.draw(first, display, access)
    if (historySource === 'input') {
      expect(previous()).not.toBe(first.texture)
      expect(copied.get(previous())).toBe(first.texture)
    } else expect(previous()).toBe(output.texture)
    const reset = runner.draw(first, { ...display, historyReset: true }, access)
    expect(previous()).toBe(first.texture)
    runner.draw(first, display, access)
    expect(previous()).not.toBe(first.texture)
    if (historySource === 'self') expect(previous()).toBe(reset.texture)
    runner.draw(next, display, access)
    expect(previous()).toBe(next.texture)
    runner.draw(next, { ...display, width: 20 }, access)
    expect(previous()).toBe(next.texture)
    expect(frames.map(({ historyReset }) => historyReset)).toEqual([true, false, true, false, true, true])
    runner.destroy()
    expect([...live]).toEqual([first, next])
    first.destroy()
    next.destroy()
    expect(live.size).toBe(0)
  })

test('input history copies a read-only image to a GPU target without a CPU upload', () => {
  const { owner, copied } = filterView()
  const source = owner.texture('source', { width: 4, height: 2, format: 'rgba8unorm', use: ['read'] })
  const { filter, previous } = observeFilter({ historySource: 'input' })
  const runner = filterRunner(owner, [filter], [requestFilter(filter)])
  runner.draw(source, display, access)
  runner.draw(source, display, access)
  const snapshot = previous()
  expect(copied.get(snapshot)).toBe(source.texture)
  expect(snapshot.isRenderTargetTexture).toBe(true)
  expect(snapshot.image).not.toHaveProperty('data')
  expect(snapshot.version).toBe(0)
  runner.destroy()
  source.destroy()
})
