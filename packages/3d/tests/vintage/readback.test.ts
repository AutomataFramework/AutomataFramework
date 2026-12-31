import { expect, test } from 'bun:test'
import type { RenderOwner } from '@automataframework/core/render'
import { projection } from '../../src/cameras/camera.ts'
import { plainLook } from '../../src/look-definition/definition.ts'
import { qualityPresets } from '../../src/scene.ts'
import { nativeColour } from '../../src/render-graph/geometry/read.ts'
import { afterSolid } from '../../src/render-graph/passes/scene.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { vintageNodes } from '../../src/look-engine/retro/nodes.ts'
import { vintageDefaults } from '../../src/look-engine/grid/settings.ts'

test('graphView restores final readback after postSolid returns or throws', async () => {
  const size = { width: 1, height: 1 }
  const owner = {
    targets: { ...size, get: () => ({}), resize() {}, destroy() {}, stencil() {}, forget() {} },
    renderer: {
      domElement: size,
      info: { render: {} },
      setSize() {},
      getRenderTarget() {},
      setRenderTarget() {},
      render() {},
    },
    gpu: { features: new Set() },
    programs: {},
    read: async () => new Uint8Array(4),
  } as unknown as RenderOwner
  const phases: string[] = []
  nativeColour.set(owner, async (phase) => {
    phases.push(phase)
    return new Uint8Array(4)
  })
  const view = graphView(owner, [], () => 0)
  view.tail.push({
    name: 'solid',
    reads: [],
    writes: [],
    build: () => ({}),
    update: (frame) => afterSolid.get(frame)!(),
  })
  const look = { ...plainLook(), nodes: () => [] }
  view.sync(selectLook3D([look], new Map(), look.name), 'medium')
  const shot = { position3D: { x: 0, y: 0, z: 1 }, target3D: { x: 0, y: 0, z: 0 } }
  const matrix = projection(shot, [1, 1], { left: 0, top: 0, right: 1, bottom: 1 })
  const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
  const reads: Promise<unknown>[] = []
  function draw(fail: boolean) {
    view.draw({ solid, projection: matrix, faded: [] }, shot, {
      postSolid(targets) {
        reads.push(targets.read())
        if (fail) throw Error('hook failed')
      },
      beforePresent(targets) {
        reads.push(targets.read())
      },
    })
  }
  try {
    draw(false)
    expect(() => draw(true)).toThrow('hook failed')
    await Promise.all([...reads, view.read()])
    expect(phases).toEqual(['postSolid', 'final', 'postSolid', 'final'])
  } finally {
    view.controls.close()
  }
})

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
