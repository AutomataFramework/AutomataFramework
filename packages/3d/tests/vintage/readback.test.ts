import { expect, test } from 'bun:test'
import type { RenderOwner } from '@automataframework/core/render'
import { qualityPresets } from '../../src/scene.ts'
import { nativeColour } from '../../src/render-graph/geometry/read.ts'
import { vintageNodes } from '../../src/vintage/look/nodes.ts'
import { vintageDefaults } from '../../src/vintage/settings/settings.ts'

for (const [edges, ambientOcclusion] of [
  [true, 'off'],
  [false, 'half'],
  [false, 'off'],
] as const) {
  test(`Vintage native colour before and after finish with edges ${edges} and occlusion ${ambientOcclusion}`, async () => {
    const sampled: string[] = []
    const owner = {
      globalUniforms: { declare() {}, set() {} },
      targets: { width: 1, height: 1, add() {}, get: (name: string) => sampled.push(name) },
      renderer: { domElement: { width: 1, height: 1 }, getRenderTarget() {}, setRenderTarget() {}, render() {} },
      gpu: { limits: { maxTextureSize: 4096 } },
      texture: () => ({ write() {}, destroy() {} }),
      programs: { program: () => ({ inputs: [], material: { id: 1 } }) },
      renderTexture: () => ({ destroy() {} }),
      read: async () => new Uint8Array(4),
    } as unknown as RenderOwner
    const passes = { ...qualityPresets.medium, ambientOcclusion }
    const nodes = vintageNodes(owner, { ...vintageDefaults, edges }, null, passes)
    try {
      const read = nativeColour.get(owner)!
      await read('postSolid')
      expect(sampled).toEqual(['colour', 'owner'])
      sampled.length = 0
      await read('final')
      expect(sampled).toEqual([edges || ambientOcclusion !== 'off' ? 'finished' : 'colour', 'owner'])
    } finally {
      for (const node of nodes) node.destroy?.()
    }
  })
}
