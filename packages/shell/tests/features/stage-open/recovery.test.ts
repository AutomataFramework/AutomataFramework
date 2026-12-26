import { expect, spyOn, test } from 'bun:test'
import { atom } from 'nanostores'
import { createEngine, createSimulationHost, rendererShared, createStats, viewOf } from '@automataframework/core'
import { prepareStage, stageGraphics } from '../../../src/stage/open.ts'

for (const fails of [false, true])
  test(`device loss keeps a pending stage safe when reopening ${fails ? 'fails' : 'succeeds'}`, async () => {
    const { document, ResizeObserver } = globalThis
    const timer = spyOn(globalThis, 'setInterval').mockImplementation(() => 0 as never)
    let resize!: () => void
    Object.assign(globalThis, {
      document: { createComment: () => ({ before() {} }) },
      ResizeObserver: class {
        constructor(callback: () => void) {
          resize = callback
        }
        observe() {}
      },
    })
    try {
      const box = { top: 0, left: 0, width: 360, height: 640 }
      const safe = atom(box)
      const parent = {
        clientWidth: box.width,
        clientHeight: box.height,
        querySelector: () => null,
        querySelectorAll: () => [],
        getBoundingClientRect: () => box,
        style: { setProperty() {} },
      } as unknown as HTMLElement
      const pending = Promise.withResolvers<void>()
      const done = Promise.withResolvers<void>()
      const resumed = Promise.withResolvers<void>()
      const fits: number[] = []
      const caps: number[] = []
      const uncovered: number[] = []
      const device = rendererShared('device', { create: () => ({ fits, caps, uncovered }) })
      let opened = 0
      const { plan } = await createEngine()
        .shared(device)
        .add({
          name: 'stage',
          build() {},
          async openRenderer(renderer) {
            if (++opened === 2) await pending.promise
            const live = () => renderer.shared(device)
            renderer.setStage?.(
              {
                canvas: Object.assign(new EventTarget(), { after() {} }) as unknown as HTMLCanvasElement,
                view: () => viewOf({ box, keep: box, size: [360, 640], grows: 'both', wholeSteps: false }),
                fit: (_width, _height, keep) => live().fits.push(keep!.width),
                setUncoveredArea: (area) => live().uncovered.push(area!.width),
                limitPixelRatio: (cap) => live().caps.push(cap),
                resolution: () => 1,
                stats: createStats(() => 0).stats,
                pointAt: () => [0, 0],
                toPage: () => ({ x: 0, y: 0, visible: !!live() }),
                background: () => 'black',
                rendererName: () => 'test',
                visibleArea: () => box,
                shakesItself: () => !!live(),
              },
              () => {},
            )
          },
        })
        .build()
      const api = {} as Parameters<typeof stageGraphics>[1]
      const layout = await prepareStage(
        { api, own: createSimulationHost(), setStage() {} },
        { parent } as Parameters<typeof prepareStage>[1],
        safe,
        plan,
      )
      const graphics = stageGraphics(
        layout.stage,
        api,
        () => 1,
        () => true,
        layout.recovering,
      )
      const shown = atom(false)
      layout.thumbs({ shown, drawn: atom([]) })
      fits.length = 0
      uncovered.length = 0
      const errors: unknown[] = []
      let resumes = 0
      const retry = layout.recover(
        {
          pause() {},
          resume() {
            resumes++
            resumed.resolve()
            done.resolve()
          },
        },
        graphics.apply,
        () => true,
        (error) => {
          errors.push(error)
          done.resolve()
        },
      )
      layout.stage.canvas.dispatchEvent(new Event('automata-device-lost'))
      layout.fit()
      safe.set({ ...box, width: 320 })
      resize()
      shown.set(true)
      layout.placedHud(parent)
      layout.clearHud()
      layout.actionRow.update()
      graphics.level.set(2)
      graphics.apply()
      const second = timer.mock.calls[0]![0] as () => void
      second()
      expect(api.view().canvas.width).toBe(360)
      expect(layout.stage.shakesItself?.()).toBeFalsy()
      expect(fits).toEqual([])
      expect(uncovered).toEqual([])
      expect(caps).toEqual([1])
      const error = Error('no device')
      if (fails) pending.reject(error)
      else pending.resolve()
      await done.promise
      expect(errors).toEqual(fails ? [error] : [])
      expect(resumes).toBe(fails ? 0 : 1)
      expect(fits).toEqual(fails ? [] : [320])
      expect(uncovered).toEqual(fits)
      expect(caps).toEqual(fails ? [1] : [1, 1.5])
      safe.set({ ...box, width: 300 })
      graphics.apply()
      second()
      expect(fits.at(-1)).toBe(fails ? undefined : 300)
      if (fails) {
        retry()
        await resumed.promise
        expect(fits).toEqual([300])
        expect(caps).toEqual([1, 1.5])
        expect(resumes).toBe(1)
      }
    } finally {
      timer.mockRestore()
      Object.assign(globalThis, { document, ResizeObserver })
    }
  })
