import { expect, spyOn, test } from 'bun:test'
import { RenderTarget, Texture, WebGPUCoordinateSystem } from 'three/webgpu'
import { texture } from 'three/tsl'
import type { RenderOwner } from '@automataframework/core/render'
import example from '../../../../docs/examples/sectors3D.json' with { type: 'json' }
import { buildSurfaces, compileSectors, type SectorsPlan } from '../../../world-builder/src/index.ts'
import { readBuiltScene } from '../../src/built-scene/read.ts'
import { slab3D } from '../vintage/hall.ts'
import { frame } from '../features/render-graph/frame.ts'
import { retroDefaults } from '../../src/look-engine/grid/settings.ts'
import { passes3D, prepareMaterial3D } from '../../src/retro/figures/order.ts'
import { retroSceneOffset } from '../../src/shaders/retro/scene/layout.ts'
import { sceneCommands3D } from '../../src/physical/surface/scene.ts'
import { neutral3D } from '../../src/look-engine/baked-light/atlas.ts'
import { sceneVertex } from '../../src/physical/vertices/vertices.ts'
import { lightingMode } from '../../src/shaders/physical/lighting/layout.ts'
import { sceneOffset } from '../../src/shaders/physical/forward/layout.ts'
import { probeVolume } from '../../src/global-light/probes/volume.ts'
import { forwardOutputs } from '../../src/render-graph/passes/forward.ts'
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
  for (const length of [8, 13])
    expect(probeVolume(owner, passes, { ...field, indirectCoefficients: new Float32Array(length) })).toBeUndefined()
  const small = { ...owner, gpu: { ...owner.gpu, limits: { ...owner.gpu.limits, maxTextureSize: 3 } } }
  expect(probeVolume(small, passes, field)).toBeUndefined()
  expect(bytes).toBe(0)
  const volume = probeVolume(owner, passes, field)!
  volume.update('day')
  volume.update('day')
  volume.update('night')
  expect(writes).toHaveLength(2)
  expect(Array.from(writes[0]!.slice(0, 7))).toEqual([0, 1, 0, 2, 1, 2, 3])
  expect(Array.from(writes[1]!.slice(40, 47))).toEqual([0, -1, 0, 2, 82, 83, 84])
  expect(writes[0]![7]).toBe(1)
  expect(writes[1]![47]).toBe(1)
  expect(bytes).toBeGreaterThan(0)
  volume.destroy()
  expect(bytes).toBe(0)
})

test('only measured shell faces distinguish roofed probes from open sky', () => {
  const plan = compileSectors(structuredClone(example) as SectorsPlan)
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  const { shell } = buildSurfaces(plan.value)
  const { meshes } = readBuiltScene(shell)
  const sky = new Uint8Array(
    meshes.flatMap((mesh) => Array.from(mesh.sky, (_, index) => (mesh.positions[index * 3 + 2]! < 6 ? 255 : 0))),
  )
  const field = {
    hash: new Uint8Array(32),
    sunKeys: ['day'],
    positions3D: [
      { x: 4, y: 1, z: 8 },
      { x: 4, y: 1, z: 2 },
    ],
    coefficients: new Float32Array(54),
    sky,
    bentNormals: new Int8Array(sky.length * 2),
  }
  const passes = { ...qualityPresets.high, globalLight: 'probes' as const }
  const writes: Float32Array[] = []
  const owner = {
    gpu: { limits: { maxTextureSize: 32 } },
    texture: () => ({ write: (data: Float32Array) => writes.push(data), destroy() {} }),
  } as unknown as RenderOwner
  const slab = slab3D(0, 0, 0, 8, 1, 10, 'stone', 1)
  slab.sky.fill(0)
  for (const scene of [{ meshes: [slab] }, readBuiltScene(shell, { light: field })]) {
    const volume = probeVolume(owner, passes, field, scene)!
    volume.update()
    volume.destroy()
  }
  const outside = (passes.lightFieldCoefficients + 1) * 4 + 7
  expect(writes[0]![7]).toBe(1)
  expect(writes[0]![outside]).toBe(1)
  expect(writes[1]![7]).toBeLessThan(0.1)
  expect(writes[1]![outside]).toBeGreaterThan(0.2)
})

test('retro draws flag probe pivots only on props, leaving shell sky measurements active', () => {
  const shell = slab3D(0, 0, 0, 1, 1, 1, 'stone', 1)
  const prop = { ...shell, owner: 2, probePivot3D: { x: 0, y: 1, z: 0 } }
  const draw = passes3D([prepareMaterial3D(prop), prepareMaterial3D(shell)], retroDefaults)
  const view = frame(16, 16)
  const flags: number[] = []
  draw(view.draws, view.camera, 16, 16, ({ data }) => flags.push(data[retroSceneOffset.probePivot]!))
  expect(flags).toEqual([1, 0])
})

test('per-pixel probe pivots keep sky visibility in the vertex stream', () => {
  const mesh = slab3D(0, 0, 0, 1, 1, 1, 'stone', 1)
  mesh.probePivot3D = { x: 0, y: 1, z: 0 }
  mesh.sky.fill(51)
  const lightField = {
    hash: new Uint8Array(32),
    sunKeys: ['day'],
    positions3D: [mesh.probePivot3D],
    coefficients: new Float32Array(27),
    sky: new Uint8Array(72),
    bentNormals: new Int8Array(144),
  }
  const settings = { lightField, splatLod: { nearPixels: 120, farPixels: 28 } }
  const [command] = sceneCommands3D([mesh], settings, neutral3D, false, undefined, true)
  expect(command!.data[sceneOffset.lightingMode]).toBe(lightingMode.probes)
  expect(command!.vertices[sceneVertex.skyOrIrradiance]).toBeCloseTo(0.2)
})

test('only screen lighting adds diffuse colour alongside film and picking outputs', () => {
  const passes = qualityPresets.ultra
  for (const globalLight of ['baked', 'probes'] as const)
    expect(forwardOutputs({ ...passes, globalLight }, true)).toEqual(['velocity', 'normal', 'owner'])
  expect(forwardOutputs({ ...passes, globalLight: 'screen' }, true)).toEqual(['velocity', 'normal', 'albedo', 'owner'])
})

test('screen lighting reads receiver colour and disposes its private targets', () => {
  const nodes: RenderNode[] = []
  const outputs: string[] = []
  const owner = {
    gpu: { api: 'webgpu', features: new Set(['rg11b10ufloat-renderable']) },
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
  const limited = { ...owner, gpu: { ...owner.gpu, features: new Set<string>() } }
  expect(screenLight(limited, passes, nodes, 'colour')).toBe('colour')
  expect(nodes).toHaveLength(0)
  expect(outputs).toEqual([])
  expect(screenLight(owner, passes, nodes, 'colour')).toBe('indirect')
  expect(outputs).toEqual(['indirect'])
  const node = nodes[0]!
  expect(node.reads).toEqual(['colour', 'depth', 'albedo'])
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
