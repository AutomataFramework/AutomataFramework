import { expect, test } from 'bun:test'
import { createSimulationHost } from '@automataframework/core'
import { drawFigure, isFigureBatch, registerFigure, updateFigure } from '../../../src/index.ts'
import { compose } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { figureList } from '../../../src/figure-draw/frame.ts'
import { liveFigures3D } from '../../../src/figure-draw/prepare.ts'
import { draws } from '../../../src/figure-draw/submit.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { orderedCards } from '../../../src/render-graph/order/pass.ts'
import { hasLate } from '../../../src/render-graph/late.ts'
import { figureOffset } from '../../../src/shaders/shared/layout.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { cloud, mesh, origin, pose, rig } from '../figure-live/parts.ts'
import { frame } from '../render-graph/frame.ts'

const card = (layer: number) => ({ ...mesh, layer, afterFinish: true })
const head = [mesh, card(2), card(1)]

test('a cloud cannot become a late card through registration or replacement', () => {
  using host = createSimulationHost()
  const backend = batchStore3D()
  const live = liveFigures3D(host, backend, draws(host))
  const invalid = { ...cloud, afterFinish: true }
  expect(() => registerFigure(host, 'head', invalid, rig)).toThrow(TypeError)
  expect(backend.bytes()).toBe(0)
  registerFigure(host, 'head', cloud, rig)
  expect(() => updateFigure(host, 'head', { replace: invalid })).toThrow(TypeError)
  live.close()
})

test('one late draw per layer follows the owner root before layer order on a full orbit', () => {
  using host = createSimulationHost()
  const backend = batchStore3D(),
    renderer = fixtureRenderer(host)
  const live = liveFigures3D(host, backend, draws(host))
  const drawing = drawing3D(renderer, backend)
  const list = figureList(drawing.list)
  registerFigure(host, 'head', head, rig)
  const bytes = backend.bytes()
  const projection = compose(origin)
  const view = frame(96, 96)
  function submit(owner: number, z: number, layerMask = 7, sortingLayer = 'back') {
    drawFigure(renderer, 'head', { ...pose, root: [...compose({ ...origin, z })] }, { owner, layerMask, sortingLayer })
  }
  const begin = () => {
    drawing.begin()
    drawing.drawing.sortingLayers = ['back', 'front']
  }
  const read = () => list(projection, () => {})
  begin()
  submit(1, 1)
  submit(2, -1)
  const shown = read()
  expect(shown.solid.draws.filter(isFigureBatch).map((batch) => batch.layer)).toEqual([0, 0])
  expect(shown.late?.map((group) => [group.owner, group.root.z, group.order, group.draws.length])).toEqual([
    [1, 1, 2, 1],
    [1, 1, 1, 1],
    [2, -1, 2, 1],
    [2, -1, 1, 1],
  ])
  const order = (angle: number) =>
    orderedCards(shown.late!, { x: 3 * Math.sin(angle), y: 1, z: 3 * Math.cos(angle) })
      .filter(isFigureBatch)
      .map((batch) => [batch.uniforms[figureOffset.owner], batch.layer])
  for (let tick = 0; tick < 120; tick++) {
    const angle = ((tick + 0.5) * Math.PI) / 60
    const far = Math.cos(angle) > 0 ? 2 : 1
    expect(order(angle)).toEqual([
      [far, 1],
      [far, 2],
      [3 - far, 1],
      [3 - far, 2],
    ])
  }
  begin()
  submit(1, 1)
  submit(2, -1, 7, 'front')
  expect(orderedCards(read().late!, { ...origin, z: 3 }).map((batch) => batch.uniforms[figureOffset.owner])).toEqual([
    1, 1, 2, 2,
  ])
  begin()
  submit(1, 1, 1)
  expect(hasLate({ ...view, draws: read() })).toBe(false)
  expect(backend.bytes()).toBe(bytes)
  begin()
  drawFigure(renderer, 'head', pose)
  expect(read().late?.map((group) => [group.owner, group.order])).toEqual([
    [undefined, 1],
    [undefined, 2],
  ])
  updateFigure(host, 'head', { part: 1, replace: { ...mesh, layer: 2 } })
  live.flush()
  begin()
  submit(1, 1)
  expect(read().late?.map((group) => group.order)).toEqual([1])
  live.close()
  expect(backend.bytes()).toBe(0)
})
