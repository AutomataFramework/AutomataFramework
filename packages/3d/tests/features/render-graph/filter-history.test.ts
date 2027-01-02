import { expect, test } from 'bun:test'
import { filterView, observeFilter, requestFilter } from '../../../../core/tests/lib/filter-view.ts'
import { screenFilters } from '../../../src/filters/nodes.ts'
import { photoFilter } from '../../../src/filters/photo.ts'
import { qualityPresets } from '../../../src/look/appearance-settings.ts'
import { frame } from './frame.ts'

const display = { width: 24, height: 12 }

for (const historySource of ['input', 'self'] as const)
  test('upscale uses ' + historySource + ' history after the photo pass and releases every view', () => {
    const { owner, copied, live } = filterView()
    const { targets } = owner
    let tick = 0
    for (const width of [8, 10]) {
      targets.resize(width, 4)
      targets.add('screen', { format: 'rgba8unorm' })
      const photo = photoFilter()
      const scene = observeFilter({ name: 'scene', space: 'scene' })
      const scale = observeFilter({ name: 'scale', space: 'upscale', filter: 'nearest', historySource })
      const finish = observeFilter({ name: 'finish', filter: 'linear' })
      const filters = [finish.filter, scale.filter, scene.filter]
      const { nodes } = screenFilters(
        owner,
        filters,
        filters.map(requestFilter),
        undefined,
        () => tick,
        qualityPresets.low,
        photo,
        undefined,
        undefined,
        [],
        display,
      )
      expect(nodes.map(({ name }) => name)).toEqual(['filter:scene', 'photo', 'filter:scale', 'filter:finish'])
      function draw(shooting = false, historyReset = false) {
        tick++
        photo.select({ filter: 'warm', exposure: 0 })
        const view = { ...frame(targets.width, targets.height), photo: shooting, historyReset }
        for (const node of nodes) {
          if (node.when?.(view) === false) continue
          node.update!(view)
          targets.get(node.name)
        }
        return targets.get('filter:scale')
      }
      const first = draw()
      const source = targets.get('filter:scene')
      expect(scale.previous()).toBe(source.texture)
      expect(first.description).toMatchObject({ ...display, filter: 'nearest' })
      expect(targets.get('filter:finish').description).toMatchObject({ ...display, filter: 'linear' })
      expect(targets.get('photo').description).toMatchObject({ width, height: 4 })
      expect(finish.frames[0]).toMatchObject({ ...display, nativeWidth: width, nativeHeight: 4 })
      const second = draw(true)
      if (historySource === 'input') expect(copied.get(scale.previous())).toBe(source.texture)
      else expect(scale.previous()).toBe(first.texture)
      draw()
      if (historySource === 'input') expect(copied.get(scale.previous())).toBe(targets.get('photo').texture)
      else expect(scale.previous()).toBe(second.texture)
      draw(true, true)
      expect(scale.previous()).toBe(targets.get('photo').texture)
      draw()
      targets.forget()
      draw()
      expect(scale.previous()).toBe(targets.get('filter:scene').texture)
      targets.resize(width + 1, 4)
      draw()
      expect(scale.previous()).toBe(targets.get('filter:scene').texture)
      expect(scale.frames.at(-1)).toMatchObject({ ...display, nativeWidth: width + 1, nativeHeight: 4 })
      expect(scale.frames.map(({ historyReset }) => historyReset)).toEqual([
        true,
        false,
        false,
        true,
        false,
        true,
        true,
      ])
      for (const node of nodes) node.destroy?.()
      targets.destroy()
      expect(live.size).toBe(0)
    }
  })
