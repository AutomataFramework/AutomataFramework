import { expect, spyOn, test } from 'bun:test'
import { RenderTarget, Texture, WebGPUCoordinateSystem } from 'three/webgpu'
import { texture } from 'three/tsl'
import type { RenderOwner } from '@automataframework/core/render'
import { probeVolume } from '../../src/global-light/probes/volume.ts'
import { screenLight } from '../../src/global-light/screen/bounce.ts'
import { qualityPresets } from '../../src/appearance/passes.ts'
import type { RenderNode } from '../../src/render-graph/types.ts'

test('only probes upload the active indirect coefficients and release their texture', () => {
  const writes: Float32Array[] = []
  let bytes = 0
  const owner = {
    gpu: { limits: { maxTextureSize: 8 } },
    texture(_name: string, { width, height }: { width: number; height: number }) {
      bytes += width * height * 16
      return {
        write(data: Float32Array) {
          writes.push(data.slice())
        },
        destroy() {
          bytes -= width * height * 16
        },
      }
    },
  } as unknown as RenderOwner
  const field = {
    hash: new Uint8Array(32),
    sunKeys: ['day', 'night'],
    positions3D: [
      { x: 0, y: 1, z: 0 },
      { x: 0, y: -1, z: 0 },
    ],
    coefficients: new Float32Array(108),
    indirectCoefficients: Float32Array.from({ length: 108 }, (_, i) => i + 1),
    sky: new Uint8Array([255, 0]),
    bentNormals: new Int8Array(4),
  }
  const passes = { ...qualityPresets.high, globalLight: 'probes' as const }
  expect(probeVolume(owner, qualityPresets.high, field)).toBeUndefined()
  expect(probeVolume(owner, { ...passes, globalLight: 'screen' }, field)).toBeUndefined()
  expect(probeVolume(owner, passes, { ...field, positions3D: [] })).toBeUndefined()
  expect(bytes).toBe(0)
  const volume = probeVolume(owner, passes, field)!
  volume.update('day')
  volume.update('day')
  volume.update('night')
  expect(writes).toHaveLength(2)
  expect(Array.from(writes[0]!.slice(0, 7))).toEqual([0, 1, 0, 2, 1, 2, 3])
  expect(Array.from(writes[1]!.slice(40, 47))).toEqual([0, -1, 0, 2, 82, 83, 84])
  expect(bytes).toBeGreaterThan(0)
  volume.destroy()
  expect(bytes).toBe(0)
})

test('screen lighting owns only colour, depth and its private targets', () => {
  const nodes: RenderNode[] = []
  const outputs: string[] = []
  const owner = {
    gpu: { api: 'webgpu' },
    renderer: { coordinateSystem: WebGPUCoordinateSystem },
    targets: {
      width: 16,
      height: 9,
      add(name: string) {
        outputs.push(name)
      },
    },
  } as unknown as RenderOwner
  const passes = { ...qualityPresets.ultra, globalLight: 'screen' as const }
  for (const globalLight of ['baked', 'probes'] as const)
    expect(screenLight(owner, { ...passes, globalLight }, nodes, 'colour')).toBe('colour')
  expect(nodes).toHaveLength(0)
  expect(outputs).toEqual([])
  expect(screenLight(owner, passes, nodes, 'colour')).toBe('indirect')
  expect(outputs).toEqual(['indirect'])
  const node = nodes[0]!
  expect(node.reads).toEqual(['colour', 'depth'])
  const target = spyOn(RenderTarget.prototype, 'dispose')
  try {
    node.build({ owner, read: () => texture(new Texture()) } as unknown as Parameters<RenderNode['build']>[0])
    node.destroy!()
    // Normal reconstruction, trace, two filter targets, preparation and output.
    expect(target).toHaveBeenCalledTimes(6)
    node.destroy!()
    expect(target).toHaveBeenCalledTimes(6)
  } finally {
    target.mockRestore()
  }
})
