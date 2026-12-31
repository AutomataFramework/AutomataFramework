import { expect, test } from 'bun:test'
import type { RenderOwner } from '@automataframework/core/render'
import { createLook, modern } from '../../../src/look.ts'
import { qualityPresets } from '../../../src/scene.ts'
import { definitionOf, type ViewControls } from '../../../src/look-definition/definition.ts'
import { lightOffset, lightRows } from '../../../src/shaders/physical/frame/layout.ts'
import { frame } from '../render-graph/frame.ts'

test('high quality orthographic nodes pack the light grid beside a single shadow cascade', async () => {
  const width = 320,
    height = 160
  let lamps = new Float32Array()
  const globals = new Map<string, unknown>()
  const owner = {
    globalUniforms: { declare() {}, set: globals.set.bind(globals) },
    gpu: { api: 'webgpu', limits: { maxTextureSize: 16384 } },
    renderer: { domElement: { width, height } },
    texture: () => ({ write() {}, destroy() {} }),
    buffer: (name: string) => ({
      write(values: Float32Array) {
        if (name === 'lamps') lamps = values.slice()
      },
      destroy() {},
    }),
    targets: { width, height, add() {}, get: () => ({ description: { width, height } }), previous: () => undefined },
  } as unknown as RenderOwner
  const look = createLook(modern)
  const state = await definitionOf(look)!.load(owner, {} as ViewControls, null)
  const nodes = look.nodes(owner, look.start, qualityPresets.high, true)
  expect(nodes.filter((node) => node.name.startsWith('shadow-cascade'))).toHaveLength(1)
  const view = frame(width, height)
  nodes[0]!.update!(view)
  expect(globals.get('grown')).toBe(0)
  expect(lamps[lightOffset.cascadeCount]).toBe(1)
  const cells = lamps.slice(lightRows.across.x, lightRows.centre.w)
  expect(cells.every(Number.isFinite)).toBe(true)
  expect(cells).toEqual(new Float32Array([1, 0, 0, 4 / 16, 0, 1, 0, 2 / 16, 0, 0, 1, 99.9 / 16, 0, 0, 2 - 50.05]))
  for (const node of nodes) node.destroy?.()
  state.releaseScene?.()
})
