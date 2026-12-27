import { expect, test } from 'bun:test'
import { createEngine, openRenderer, pickViews, type Renderer } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { flatView } from '../src/camera/projection.ts'
import { editorModule2D, module2D } from '../src/index.ts'
import { lightModule2D, lightReport2D, setLightQuality2D } from '../src/light/index.ts'
import { cardPicking } from '../src/picking/cards.ts'
import { stage2D, started } from '../src/renderer/renderer.ts'
import { drawPane, paneHits } from './lib/ground-pane.ts'

async function openStage(renderer: Renderer) {
  const area = { left: 0, top: 0, width: 96, height: 96 }
  const canvas = {
    ...area,
    after() {},
    getBoundingClientRect: () => area,
    ownerDocument: {
      createElement: () => ({
        dataset: {},
        style: {},
        getContext: () => ({ scale() {}, drawImage() {} }),
        remove() {},
      }),
    },
  }
  const owner = {
    gpu: { limits: { maxTextureSize: 1024 } },
    renderer: { setSize() {} },
    programs: { add() {}, program: () => ({}) },
    texture: () => ({ destroy() {} }),
    target() {},
    buffer: () => ({ attribute: {}, destroy() {} }),
    renderTexture: (name: string) => ({ texture: { name }, destroy() {} }),
  } as unknown as RenderOwner
  const live = {
    area,
    grid: area,
    pool: [],
    used: 0,
    counter: { count() {} },
    textures: new Map([['tile', { width: 32, height: 32, atlas: { name: 'tile' } }]]),
    cards: {
      owner,
      fork: () => ({ draw() {}, pick: cardPicking.bind(null, owner), destroy() {} }),
      destroy() {},
    },
  }
  Object.assign(renderer.shared(stage2D), { canvas, live })
  pickViews(renderer).canvas = renderer.shared(stage2D).canvas
}

test('a flat editor pane picks the floor and empty space through a ground shadow', async () => {
  const { plan } = await createEngine()
    .add({ ...module2D(), openRenderer: openStage }, editorModule2D(), lightModule2D())
    .build()
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  drawPane(renderer)
  const live = started(renderer)
  live.beforePresent!(flatView(live.area))
  expect(live.pool[1]!.picture.atlas.name).toBe('ground shadow')
  expect(await paneHits(renderer)).toEqual({ floor: '17', empty: undefined })
})

test('a small device keeps its startup reduction until the game selects a level', async () => {
  const { plan } = await createEngine()
    .add({ ...module2D(), openRenderer: openStage }, lightModule2D({ quality: 'ultra' }))
    .build()
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const live = started(renderer)
  function present() {
    live.beforePresent!(flatView(live.area))
    return lightReport2D(renderer)
  }
  const first = present()
  expect(first).toMatchObject({
    quality: 'high',
    lowered: [{ setting: 'quality', reason: expect.stringContaining('1024') }],
  })
  first.quality = 'low'
  expect(present().quality).toBe('high')
  expect(present().lowered).toEqual(first.lowered)
  setLightQuality2D(renderer, 'medium')
  expect(lightReport2D(renderer).quality).toBe('high')
  expect(present()).toMatchObject({ quality: 'medium', lowered: [] })
})

test('a look reports its level only when the game tries to override it', async () => {
  const { plan } = await createEngine()
    .add({ ...module2D(), openRenderer: openStage }, { name: '3d', build() {} }, lightModule2D())
    .build()
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement, quality: 'high' })
  const live = started(renderer)
  function present() {
    live.beforePresent!(flatView(live.area))
    return lightReport2D(renderer)
  }
  expect(present()).toMatchObject({ quality: 'high', lowered: [] })
  const ignored = { setting: 'quality', reason: 'The look sets the quality level.' }
  setLightQuality2D(renderer, 'low')
  expect(lightReport2D(renderer).lowered).toEqual([ignored])
  setLightQuality2D(renderer, 'medium')
  expect(present()).toMatchObject({ quality: 'high', lowered: [ignored] })
  expect(present().lowered).toEqual([ignored])
})
