import { expect, test } from 'bun:test'
import type { RenderOwner, RenderTexture } from '@automataframework/core/render'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { renderView } from '../../../src/index.ts'
import { frame } from './frame.ts'

test('a view request inside build identifies the node and clears the guard after failure', () => {
  const owner = {
    targets: { stencil() {} },
    gpu: { api: 'webgpu', features: new Set() },
  } as unknown as RenderOwner
  const request = () => renderView(owner, {} as RenderTexture, frame(32, 32))
  expect(() =>
    createRenderGraph3D(owner, [
      {
        name: 'gate monitor',
        reads: [],
        writes: [],
        build() {
          request()
          return {}
        },
      },
    ]),
  ).toThrow('Cannot call renderView inside build of "gate monitor".')
  expect(request).toThrow('live texture')
})
